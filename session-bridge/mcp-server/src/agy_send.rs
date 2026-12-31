//! Direct messages into a live Antigravity CLI (`agy`) conversation.
//!
//! Each standalone `agy` process serves its own conversations, and a message must reach the model
//! inside that process. Measured on agy 1.6.1 (2026-12-25): agy's own `send_message` tool, called
//! from another process, loads the conversation there and runs the turn there, so the window that
//! holds it never shows the message and its history forks. No outside process can start a turn in
//! the right one: hooks and MCP servers get no server address or token, and the CLI runs no
//! sidecars. What does wake an idle conversation is the end of one of its own background commands.
//!
//! So the conversation keeps `session-bridge agy-wait <id>` running in the background. It only
//! reads: it ends when a notice addressed to the conversation is waiting. agy then starts a turn,
//! whose `PreInvocation` hook hands the notice to the model and moves the direct cursor. The `Stop`
//! hook asks the agent to start the command (`arm_text`), and `send_message` reads the cursor as the
//! evidence that the message was handed over.
use crate::{
    agy::{agy_summary, discover_agy, AgyEndpoint},
    codex::{is_thread_id, read_limited},
    cursor::{get_agy_direct, get_direct},
    endpoints::Roots,
    hook::now_ms,
    send::SendResult,
    server::post_notice_from,
    sessions::Session,
    state::{endpoint_path, update},
    store::{check_message, Store},
    tools::PostNoticeArgs,
    wake::{GUARD_MAX_PER_HOUR, HOUR_MS, POLL_MS},
};
use anyhow::{anyhow, Result};
use std::{
    path::Path,
    time::{Duration, Instant},
};

/// The subcommand that waits; `waiting` finds it by this name in `/proc/<pid>/cmdline`.
pub const WAIT_COMMAND: &str = "agy-wait";
/// The title of a direct message's notice.
pub const MESSAGE_TITLE: &str = "Message from a peer session";
/// Polls between two looks at whether the conversation is still live (about a minute).
const LIVE_EVERY: u32 = 30;
/// How often the sender looks at the receiver's cursor.
const OBSERVE_MS: u64 = 250;

fn argv(roots: &Roots, pid: &str) -> Vec<String> {
    read_limited(&roots.proc_root.join(pid).join("cmdline"), 65536)
        .unwrap_or_default()
        .split(|b| *b == 0)
        .map(|a| String::from_utf8_lossy(a).into_owned())
        .collect()
}

/// Whether a process other than `except` runs `session-bridge agy-wait <session_id>`.
fn waiting_except(roots: &Roots, session_id: &str, except: u32) -> bool {
    let Ok(entries) = std::fs::read_dir(&roots.proc_root) else {
        return false;
    };
    entries.flatten().any(|e| {
        let name = e.file_name();
        let Some(pid) = name.to_str().filter(|s| s.parse::<u32>().is_ok()) else {
            return false;
        };
        if pid.parse() == Ok(except) {
            return false;
        }
        let args = argv(roots, pid);
        args.len() >= 3
            && Path::new(&args[0])
                .file_name()
                .is_some_and(|n| n == "session-bridge")
            && args[1] == WAIT_COMMAND
            && args[2] == session_id
    })
}

/// Whether the conversation has a wait running, so that a message wakes it.
pub fn waiting(roots: &Roots, session_id: &str) -> bool {
    waiting_except(roots, session_id, 0)
}

/// Whether agy process `pid` runs in print mode (`-p`, `--print`, `--prompt`, or a driver that sets
/// `--input-format` or `--output-format`): it ends with its turn, or a program waits for that end,
/// and a turn does not end while the wait runs. So nobody can wake it.
fn headless(roots: &Roots, pid: u32) -> bool {
    argv(roots, &pid.to_string()).iter().skip(1).any(|a| {
        a.starts_with('-')
            && matches!(
                a.trim_start_matches('-').split('=').next(),
                Some("p" | "print" | "prompt" | "input-format" | "output-format")
            )
    })
}

/// What the hook tells the agent, so that a message can wake its conversation.
pub fn arm_text(session_id: &str) -> String {
    format!(
        "session-bridge: keep this conversation reachable. Run `session-bridge {WAIT_COMMAND} {session_id}` \
         once with run_command as a background command (WaitMsBeforeAsync 500, BypassSandbox true: \
         the sandbox hides the folder that it reads), then end your turn \
         with the one word `Ready.`: do not wait for it or poll it. It ends when another session sends you a message, and \
         that wakes you. To message a conversation of another agy window, use the session-bridge \
         tool send_message, not your built-in send_message: the built-in one runs that \
         conversation here, where its own window does not show it."
    )
}

/// How many messages the conversation got in the hour before `now`, when they are more than
/// `GUARD_MAX_PER_HOUR`: two agents that answer each other would wake each other without end, so
/// then no wait is started. A store that cannot be read counts as no messages.
fn too_many_messages(state: &Path, session_id: &str, now: i64) -> Option<usize> {
    let since = now - HOUR_MS;
    let last_hour = Store::open_read_only(&state.join("notices.db"))
        .and_then(|s| s.direct_after(session_id, 0, usize::MAX >> 1))
        .map(|v| v.iter().filter(|n| n.at_ms >= since).count())
        .unwrap_or_default();
    (last_hour > GUARD_MAX_PER_HOUR).then_some(last_hour)
}

/// The request to start the wait, or `None` when one runs, when the process is headless, when
/// `wait` would say not to run it again (`too_many_messages`), or after `GUARD_MAX_PER_HOUR`
/// requests in an hour (each one costs the agent a step).
pub fn ask_to_arm(target: &AgyEndpoint, roots: &Roots, state: &Path, now: i64) -> Option<String> {
    if headless(roots, target.pid)
        || waiting(roots, &target.session_id)
        || too_many_messages(state, &target.session_id, now).is_some()
    {
        return None;
    }
    let mut ask = false;
    update(&endpoint_path(state, &target.storage_profile(), 0), |s| {
        s.wake_ms.retain(|&w| now - w <= HOUR_MS);
        ask = s.wake_ms.len() < GUARD_MAX_PER_HOUR;
        if ask {
            s.wake_ms.push(now);
        }
    })
    .ok()?;
    ask.then(|| arm_text(&target.session_id))
}

/// `session-bridge agy-wait <id>`: return when a notice addressed to the conversation waits, with
/// the text the woken agent reads. It writes nothing. agy's terminal sandbox (on in Auto mode)
/// hides `~/.local/state`, so there it ends at once with an error (seen on agy 1.6.4, 2026-12-28).
/// `sleep` gets the milliseconds of one poll.
pub fn wait(roots: &Roots, state: &Path, session_id: &str, sleep: &dyn Fn(u64)) -> Result<String> {
    anyhow::ensure!(
        is_thread_id(session_id),
        "{WAIT_COMMAND} needs the id of this agy conversation"
    );
    if waiting_except(roots, session_id, std::process::id()) {
        return Ok("A wait already runs for this conversation: nothing to do.".into());
    }
    let live = || {
        discover_agy(roots)
            .iter()
            .any(|e| e.session_id == session_id)
    };
    // In agy's sandbox the host's processes can be invisible: only a conversation that was seen
    // live can be seen to end.
    let was_live = live();
    let db = state.join("notices.db");
    // The first read fails loudly; later ones may meet a busy store and try again.
    let mut notices = pending(&db, state, session_id)?;
    let mut polls = 0u32;
    while notices.is_empty() {
        sleep(POLL_MS);
        polls += 1;
        if polls.is_multiple_of(LIVE_EVERY) && was_live && !live() {
            return Ok("The conversation has ended.".into());
        }
        notices = pending(&db, state, session_id).unwrap_or_default();
    }
    Ok(match too_many_messages(state, session_id, now_ms()) {
        Some(last_hour) => format!(
            "A message from another session is in your context. This conversation got {last_hour} \
             messages in the last hour: do not run this command again now."
        ),
        None => {
            "A message from another session is in your context. Run this same command again in the \
                 background, so that the next one wakes you too."
                .into()
        }
    })
}

fn pending(db: &Path, state: &Path, session_id: &str) -> Result<Vec<crate::store::Notice>> {
    let after = get_agy_direct(state, session_id);
    Ok(Store::open_read_only(db)?.direct_after(session_id, after, 1)?)
}

/// Put `message` into the live conversation `target` and look for the evidence that its model got
/// it: `observed` when the hook handed it over within `timeout_s`, else `queued`.
pub async fn send_agy(
    caller: &Session,
    target: &AgyEndpoint,
    message: &str,
    timeout_s: u64,
    roots: &Roots,
    state: &Path,
) -> Result<SendResult> {
    check_message("an agy session", message)?;
    let cwd = caller
        .cwd()
        .ok_or_else(|| anyhow!("calling thread cwd is unavailable"))?;
    let armed = waiting(roots, &target.session_id);
    let idle = agy_summary(&target.data_dir, &target.session_id)
        .1
        .as_deref()
        == Some("idle");
    let me = caller.storage_id();
    let seq = post_notice_from(
        state,
        (&me.0, me.1),
        caller.session_id(),
        cwd,
        PostNoticeArgs {
            title: MESSAGE_TITLE.into(),
            body: message.into(),
            refs: vec![],
            to: Some(target.key()),
        },
        Some(target.session_id.clone()),
    )?;
    let profile = target.storage_profile();
    let deadline = Instant::now() + Duration::from_secs(timeout_s.clamp(1, 30));
    let observed = loop {
        if get_direct(state, &profile, &target.session_id) >= seq {
            break true;
        }
        // Nothing will wake an idle conversation without a wait: do not spend the budget.
        if Instant::now() >= deadline || (idle && !armed) {
            break false;
        }
        tokio::time::sleep(Duration::from_millis(OBSERVE_MS)).await;
    };
    let reason = if observed {
        "the conversation's hook handed the message to its model"
    } else if armed {
        "queued: a wait runs there, so the conversation wakes for it; not seen handed over yet"
    } else {
        "queued: no wait runs there, so the conversation reads it at its next model call (an idle one: after its user's next prompt)"
    };
    Ok(SendResult {
        message_id: format!("notice {seq}"),
        target: target.key(),
        status: if observed { "observed" } else { "queued" },
        at: chrono::Utc::now().to_rfc3339(),
        reason: format!("{reason}. An answer comes as a notice addressed to you."),
    })
}
