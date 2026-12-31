//! The bridge tool bodies, shared by the MCP server (`server.rs`) and the
//! `session-bridge call` CLI that OpenCode sessions use. Each body gets an already
//! resolved caller; how the caller was identified is the entry point's job.

use crate::agy_ask::{answers_waiting_ask, ask_agy};
use crate::agy_send::{send_agy, waiting, MESSAGE_TITLE};
use crate::ask::{ask, clamp_timeout, fork_binary};
use crate::codex::thread_is_free;
use crate::codex_process::{ask_codex, locate_codex};
use crate::diag;
use crate::endpoints::{repo_of, target_exe, Roots};
use crate::opencode_api::{locate_opencode, CliApi};
use crate::opencode_ask::ask_opencode;
use crate::opencode_send::send_opencode;
use crate::paths::short_profile;
use crate::send::send_codex;
use crate::server::{addressed_result, now_ms, post_notice_from, receiver_label};
use crate::sessions::{resolve_noted, resolve_session, split_by_repo, Session};
use crate::socket_send::{self, new_msg_id, wire_line};
use crate::state::{endpoint_path, load_or_default, update};
use crate::store::{advised_note, check_bounds, check_message};
use crate::wake::{guard_allows, HOUR_MS};
use anyhow::{anyhow, Result};
use rmcp::schemars;
use serde::Deserialize;
use std::path::{Path, PathBuf};

#[derive(Debug, Default, Deserialize, schemars::JsonSchema)]
pub struct ListSessionsArgs {
    /// List sessions of every repository. Default false: only the caller's repository.
    #[serde(default)]
    pub all: bool,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
pub struct AskArgs {
    /// Claude endpoint, canonical Codex address, OpenCode address (`opencode:<data dir>:<ses_id>`), UUID/prefix or unambiguous session name.
    pub target: String,
    /// The question to ask the target session (to an agy session at most 3500 characters).
    pub question: String,
    /// Codex model id or OpenCode `provider/model`; the default is the target's own model. Ignored for Claude (the fork runs on the session's own model) and refused for agy.
    #[serde(default)]
    pub model: Option<String>,
    /// Seconds to wait for the answer (default 120, clamped to 1..=300).
    #[serde(default)]
    pub timeout_s: Option<u64>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
pub struct SendMessageArgs {
    /// Exact address from list_sessions, UUID/prefix or unambiguous name. `to` is accepted as an alias.
    #[serde(alias = "to")]
    pub target: String,
    /// Peer message, at most 16000 characters (4000 to a Claude Code or agy session). Starts a normal target turn.
    pub message: String,
    /// Queue/observation budget in seconds (default 20, clamped to 1..=30).
    #[serde(default)]
    pub timeout_s: Option<u64>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
pub struct PostNoticeArgs {
    /// Short title (at most 120 characters).
    #[schemars(length(max = 120))]
    pub title: String,
    /// Notice body (at most 4000 characters). A broadcast shows the first 600: put the action there.
    #[schemars(length(max = 4000))]
    pub body: String,
    /// References such as files, branches or commits (at most 20, 2000 characters in all).
    #[serde(default)]
    pub refs: Vec<String>,
    /// Optional target: a session key, session id, id prefix of 4 or more characters, or name; without it the notice goes to the repository.
    #[serde(default, alias = "target")]
    pub to: Option<String>,
}

/// The listing, one line per session; `caller` gets the `(you)` mark.
pub async fn list_sessions(
    caller: Option<&Session>,
    sessions: &[Session],
    notes: &[String],
    args: ListSessionsArgs,
) -> Result<String> {
    let me = caller.map(Session::identity);
    let my_repo = caller.and_then(Session::cwd).and_then(repo_of);
    let (shown, hidden): (Vec<&Session>, Vec<&Session>) = match (&my_repo, args.all) {
        (Some(repo), false) => split_by_repo(sessions, repo, &repo_of),
        _ => (sessions.iter().collect(), Vec::new()),
    };
    let mut lines: Vec<String> = shown
        .iter()
        .map(|s| s.render(me.as_deref() == Some(s.identity().as_str())))
        .collect();
    if lines.is_empty() {
        lines.push(match my_repo.as_ref().filter(|_| !args.all) {
            Some(repo) => format!("No live sessions in this repository ({}).", repo.display()),
            None => "No live Claude Code sessions, rollout-backed Codex threads, OpenCode sessions or agy conversations found.".into(),
        });
    }
    if !hidden.is_empty() {
        lines.push(format!(
            "{} more session(s) in other repositories are not shown. Call list_sessions with all=true to list them.",
            hidden.len()
        ));
    }
    if my_repo.is_none() && !args.all {
        lines.push("Repository filter not applied: the caller's repository is unknown, so every session is listed.".into());
    }
    lines.push("Scope: live sessions on this Linux machine. A saved Codex thread that is not loaded is not listed.".into());
    for note in notes {
        lines.push(format!("Discovery note: {note}"));
    }
    Ok(lines.join("\n"))
}

pub async fn ask_session(
    caller: &Session,
    sessions: &[Session],
    notes: &[String],
    args: AskArgs,
    roots: &Roots,
    state: &Path,
) -> Result<String> {
    let target = resolve_noted(sessions, &args.target, Some(&caller.identity()), notes)?.clone();
    // An agy conversation answers in its own live turn, by notices to the asking session.
    if let Session::Agy(agy) = &target {
        return ask_agy(caller, agy, &args, state).await;
    }
    let (profile, pid) = caller.storage_id();
    let asker = format!("{}:{}", short_profile(&profile), pid);
    ask_target(&target, &asker, &args, None, roots, state).await
}

/// `read_roots` are the folders a Claude Code fork may look things up in, and then its only ones;
/// an empty list lets it read nothing (`ask::fork_guard`). `None`: no limit on what it reads.
pub async fn ask_target(
    target: &Session,
    asker: &str,
    args: &AskArgs,
    read_roots: Option<&[PathBuf]>,
    roots: &Roots,
    state: &Path,
) -> Result<String> {
    let timeout = clamp_timeout(args.timeout_s);
    // Only the Claude fork has the guard that holds it to folders.
    if read_roots.is_some() && !matches!(target, Session::Claude(_)) {
        return Err(anyhow!("readRoots works for Claude Code sessions only"));
    }
    match target {
        Session::Claude(target) => {
            let bin = fork_binary(&|k| std::env::var(k).ok(), target_exe(target))?;
            let result = ask(
                &bin.to_string_lossy(),
                target,
                asker,
                &args.question,
                timeout,
                state,
                read_roots,
            )
            .await?;
            Ok(serde_json::to_string_pretty(&result)?)
        }
        Session::Codex(target) => {
            let bin = locate_codex(&|k| std::env::var(k).ok())?;
            let result = ask_codex(
                &bin,
                target,
                roots,
                &args.question,
                args.model.as_deref(),
                timeout,
                state,
            )
            .await?;
            Ok(serde_json::to_string_pretty(&result)?)
        }
        // Like Codex, outside the Claude USD meter: no budget check, no ask log, no charge.
        Session::OpenCode(target) => {
            let bin = locate_opencode(&|k| std::env::var(k).ok())?;
            // Leave time after the ask deadline to interrupt and remove the fork.
            let timeout = std::time::Duration::from_secs(timeout);
            let api = CliApi {
                bin,
                timeout: timeout + std::time::Duration::from_secs(30),
            };
            let result =
                ask_opencode(&api, target, &args.question, args.model.as_deref(), timeout).await?;
            Ok(serde_json::to_string_pretty(&result)?)
        }
        Session::Agy(_) => Err(anyhow!(
            "an agy session answers by a notice addressed to the asking session, and this asker has none: ask from a live session with ask_session"
        )),
    }
}

pub async fn send_message(
    caller: &Session,
    sessions: &[Session],
    notes: &[String],
    args: SendMessageArgs,
    roots: &Roots,
    state: &Path,
) -> Result<String> {
    let sender = caller.identity();
    let target = resolve_noted(sessions, &args.target, Some(&sender), notes)?;
    // A message to agy travels as a notice, which needs its author's session and repository.
    if let Session::Agy(agy) = target {
        let timeout_s = args.timeout_s.unwrap_or(20);
        let result = send_agy(caller, agy, &args.message, timeout_s, roots, state).await?;
        return Ok(serde_json::to_string_pretty(&result)?);
    }
    // A message to a Claude Code session is an addressed notice: one path, one plafond.
    if matches!(target, Session::Claude(_)) {
        check_message("a Claude Code session", &args.message)?;
        let notice = PostNoticeArgs {
            title: MESSAGE_TITLE.into(),
            body: args.message,
            refs: vec![],
            to: Some(target.key()),
        };
        return post_notice(caller, sessions, notice, roots, state).await;
    }
    send_target(target, &sender, Some(caller.session_id()), &args, roots).await
}

/// `reply_to` is the session id that an answer goes to; a sender that is no session has none.
pub async fn send_target(
    target: &Session,
    sender: &str,
    reply_to: Option<&str>,
    args: &SendMessageArgs,
    roots: &Roots,
) -> Result<String> {
    let target = match target {
        Session::Codex(target) => target,
        Session::OpenCode(target) => {
            let bin = locate_opencode(&|k| std::env::var(k).ok())?;
            let timeout_s = args.timeout_s.unwrap_or(20);
            let api = CliApi {
                bin,
                timeout: std::time::Duration::from_secs(10),
            };
            let result =
                send_opencode(&api, target, sender, reply_to, &args.message, timeout_s).await?;
            return Ok(serde_json::to_string_pretty(&result)?);
        }
        Session::Claude(_) | Session::Agy(_) => {
            return Err(anyhow!(
                "a message to a Claude Code or agy session needs a live sending session, which this sender is not: send it from a session with send_message"
            ));
        }
    };
    let bin = locate_codex(&|k| std::env::var(k).ok())?;
    let result = send_codex(
        &bin,
        target,
        sender,
        reply_to,
        &args.message,
        args.timeout_s.unwrap_or(20),
        roots,
    )
    .await?;
    Ok(serde_json::to_string_pretty(&result)?)
}

/// Author identity and repository come from `caller`; for an OpenCode caller that is the
/// session's storage identity (logical pid 0) and its directory.
pub async fn post_notice(
    caller: &Session,
    sessions: &[Session],
    args: PostNoticeArgs,
    roots: &Roots,
    state: &Path,
) -> Result<String> {
    let cwd = caller
        .cwd()
        .ok_or_else(|| anyhow!("calling thread cwd is unavailable"))?;
    // An addressed notice resolves its target first: a failure posts nothing.
    let target = match args.to.as_deref() {
        Some(to) => {
            let t = resolve_session(sessions, to, Some(&caller.identity()))?;
            // OpenCode hooks never read addressed notices, so one posted there would vanish.
            if matches!(t, Session::OpenCode(_)) {
                return Err(anyhow!(
                    "addressed notices support Claude Code, Codex and agy targets only; use send_message for an OpenCode session"
                ));
            }
            Some(t)
        }
        None => None,
    };
    // Read the lengths before `args` moves: a notice over its advised length but inside the
    // tolerance is stored whole, and the result says so.
    let note = advised_note(&args.title, &args.body);
    let with_note = |result: String| match &note {
        Some(note) => format!("{result} {note}"),
        None => result,
    };
    if let Some(t) = target {
        if let Some(sent) = send_by_socket(caller, t, &args, state) {
            return Ok(with_note(sent));
        }
        if matches!(t, Session::Codex(_)) {
            match locate_codex(&|k| std::env::var(k).ok()) {
                Ok(bin) => {
                    if let Some(sent) = start_codex_turn(&bin, caller, t, &args, roots, state).await
                    {
                        return Ok(with_note(sent));
                    }
                }
                Err(err) => diag::note(&format!("no turn started in {}: {err}", t.key())),
            }
        }
    }
    let to_session = target.map(|t| t.session_id().to_string());
    let me = caller.storage_id();
    let seq = post_notice_from(
        state,
        (&me.0, me.1),
        caller.session_id(),
        cwd,
        args,
        to_session,
    )?;
    let result = match target {
        None => format!("Posted notice {seq}."),
        Some(t) => {
            let (profile, pid) = t.storage_id();
            let mut st = load_or_default(&endpoint_path(state, &profile, pid));
            // The wait of an agy conversation is a process, not a claim in its endpoint state.
            if matches!(t, Session::Agy(_)) && waiting(&Roots::system(), t.session_id()) {
                st.watch_until_ms = i64::MAX;
            }
            addressed_result(seq, &label_of(t), &st, now_ms(), t.harness())
        }
    };
    Ok(with_note(result))
}

/// How a result names session `t`: `<name> (<profile>:<id8>)`, or its key when it has no name.
fn label_of(t: &Session) -> String {
    let claude_profile = matches!(t, Session::Claude(_)).then(|| t.storage_id().0);
    receiver_label(
        t.name(),
        &t.key(),
        claude_profile.as_deref(),
        t.session_id(),
    )
}

/// Deliver an addressed notice by the messaging socket of a Claude Code target, for a caller that
/// has no native `SendMessage` (agy, Codex): the message wakes an idle session. A Claude caller is
/// left to the `dm.ts` mod. `None` leaves the notice to the queue: another kind of target, no
/// socket, a notice over its bounds (the store then refuses it), the answer to an ask that still
/// waits for it in the store, the wake plafond reached, or a socket that did not take the line.
fn send_by_socket(
    caller: &Session,
    target: &Session,
    args: &PostNoticeArgs,
    state: &Path,
) -> Option<String> {
    let Session::Claude(e) = target else {
        return None;
    };
    if matches!(caller, Session::Claude(_)) {
        return None;
    }
    let socket = e.socket.as_ref()?;
    check_bounds(&args.title, &args.body, &args.refs).ok()?;
    let (profile, pid) = target.storage_id();
    let path = endpoint_path(state, &profile, pid);
    let now = now_ms();
    if answers_waiting_ask(state, &args.title, now)
        || !guard_allows(&load_or_default(&path).wake_ms, now)
    {
        return None;
    }
    let content = socket_send::content(
        &sender_label(caller),
        caller.session_id(),
        &args.title,
        &args.body,
        &args.refs,
    );
    let line = wire_line(&content, &new_msg_id());
    if let Err(err) = socket_send::send(socket, &line) {
        diag::note(&format!("socket delivery to {}: {err}", target.key()));
        return None;
    }
    record_wake(&path, now);
    Some(format!(
        "Sent to {} by its messaging socket: it is in that session's inbox and wakes it when idle. \
         The answer comes as a message of its own.",
        label_of(target)
    ))
}

/// How a delivered message names its sender: the harness, the name when it has one, and the first 8
/// characters of its id. The key of an agy or Codex session holds a path, which a receiver does not
/// need.
fn sender_label(caller: &Session) -> String {
    let id8: String = caller.session_id().chars().take(8).collect();
    match caller.name() {
        Some(name) => format!("{} {name} ({id8})", caller.harness()),
        None => format!("{} {id8}", caller.harness()),
    }
}

/// Count a delivery that wakes the receiver against its plafond.
fn record_wake(path: &Path, now: i64) {
    if let Err(err) = update(path, |s| {
        s.wake_ms.retain(|&w| now - w <= HOUR_MS);
        s.wake_ms.push(now);
    }) {
        diag::note(&format!("could not record the wake time: {err}"));
    }
}

/// How long the queue command and the look for the new turn may take, in seconds.
const CODEX_TURN_S: u64 = 10;

/// Deliver an addressed notice to an idle Codex thread as a message of its queue, which starts a
/// turn there that its account pays. `None` leaves the notice to the store: another kind of target,
/// a notice over its bounds (the store then refuses it), a thread in a turn (its hook hands the
/// notice over inside that turn, where a queued message waits for the end and costs a turn of its
/// own) or interrupted by its user, the wake plafond reached, or a send that failed before it queued anything. A send that may
/// have queued the message is never stored as well.
pub async fn start_codex_turn(
    bin: &Path,
    caller: &Session,
    target: &Session,
    args: &PostNoticeArgs,
    roots: &Roots,
    state: &Path,
) -> Option<String> {
    let Session::Codex(e) = target else {
        return None;
    };
    check_bounds(&args.title, &args.body, &args.refs).ok()?;
    let (profile, pid) = target.storage_id();
    let path = endpoint_path(state, &profile, pid);
    let now = now_ms();
    if !guard_allows(&load_or_default(&path).wake_ms, now) || !thread_is_free(&e.transcript_path) {
        return None;
    }
    let text = socket_send::notice_text(caller.session_id(), &args.title, &args.body, &args.refs);
    let sent = match send_codex(
        bin,
        e,
        &sender_label(caller),
        None,
        &text,
        CODEX_TURN_S,
        roots,
    )
    .await
    {
        Ok(sent) => sent,
        Err(err) => {
            diag::note(&format!("no turn started in {}: {err}", target.key()));
            return None;
        }
    };
    record_wake(&path, now);
    let to = label_of(target);
    Some(match sent.status {
        "observed" => format!(
            "Sent to {to}: the thread was idle and a turn started there. The answer comes as a message of its own."
        ),
        "queued" => format!(
            "Sent to {to}: Codex took it into the thread's queue; no turn was seen to start yet. Do not send it again."
        ),
        _ => format!(
            "Sent to {to}, not confirmed ({}). It may still arrive: ask that session before you send it again.",
            sent.reason
        ),
    })
}
