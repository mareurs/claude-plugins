use clap::{Parser, Subcommand};
use rmcp::{transport::io::stdio, ServiceExt};
use session_bridge_mcp::ask::locate_claude;
use session_bridge_mcp::diag;
use session_bridge_mcp::endpoints::{claude_pid_of, repo_of, Roots};
use session_bridge_mcp::filter::{drain_unfiltered, run_filter};
use session_bridge_mcp::hook::{
    emit, emit_with_message, now_ms, on_trigger_full, session_start, spawn_worker, HookInput,
};
use session_bridge_mcp::paths::{is_safe_component, profile_of, short_profile, state_root};
use session_bridge_mcp::server::Bridge;
use session_bridge_mcp::store::Store;
use std::io::Read;

const INLINE_CALLER_META: &str = "io.github.mareurs/sessionBridgeCaller";
const INLINE_CALLER: &str = "copilot-agent-host";

#[derive(Parser)]
#[command(
    name = "session-bridge",
    version,
    about = "Channel between Claude Code sessions"
)]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    /// Run the MCP server over stdio.
    Serve,
    /// List live sessions without a model call.
    Sessions {
        #[arg(long)]
        json: bool,
    },
    /// Handle one host hook event (JSON on stdin), fail-open.
    Hook {
        event: String,
        #[arg(long,default_value="claude",value_parser=["claude","codex","opencode","agy"])]
        harness: String,
    },
    /// Wait for an addressed notice and wake an idle Claude session (asyncRewake hook).
    Watch,
    /// Wait until a notice addressed to this agy conversation arrives: the agent runs it in the
    /// background, and its end wakes the conversation.
    AgyWait {
        /// The conversation id.
        conversation: String,
    },
    /// Deny the tools a fork may not call (`PreToolUse` hook of `ask_session`'s forks), fail-closed.
    ForkGuard,
    /// Filter Claude notices against a session transcript.
    Filter {
        #[arg(long)]
        profile: String,
        #[arg(long)]
        pid: u32,
    },
    /// Settle one OpenCode session's pending notices as unfiltered verdicts.
    OpencodeFilter {
        #[arg(long)]
        profile: String,
    },
    /// Settle one agy conversation's pending notices as unfiltered verdicts.
    AgyFilter {
        #[arg(long)]
        profile: String,
    },
    /// Filter one Codex thread's pending notices under its own account.
    CodexFilter {
        #[arg(long)]
        profile: String,
    },
    /// Run one bridge tool for an OpenCode session: JSON arguments on stdin, the tool's
    /// output on stdout; an error goes to stderr with exit code 2.
    Call {
        tool: String,
        /// The calling session's id, as OpenCode's plugin passes it (`tctx.sessionID`).
        #[arg(long)]
        opencode_caller: String,
    },
    /// Act as the local operator via an exact key and session id (JSON on stdin).
    Operator { action: OperatorAction },
    /// Print one notice whole, by its number.
    Notice { seq: i64 },
    /// List notices for a repository or across all repositories.
    Notices {
        #[arg(
            long,
            conflicts_with = "all_repos",
            required_unless_present = "all_repos"
        )]
        repo: Option<String>,
        #[arg(long, conflicts_with_all = ["repo", "after"], requires = "since_ms")]
        all_repos: bool,
        #[arg(long, conflicts_with_all = ["since_ms", "all_repos"], required_unless_present = "since_ms")]
        after: Option<u64>,
        #[arg(long, conflicts_with = "after", allow_hyphen_values = true)]
        since_ms: Option<i64>,
        #[arg(long)]
        json: bool,
    },
}

#[derive(Clone, Copy, clap::ValueEnum)]
enum OperatorAction {
    Ask,
    Send,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct OperatorArgs {
    key: String,
    session_id: String,
    text: String,
    #[serde(default)]
    model: Option<String>,
    /// Who a `send` is signed as. Absent or blank: the operator itself.
    #[serde(default)]
    sender: Option<String>,
    /// The folders the fork of an `ask` may look things up in; an empty list: it reads nothing.
    #[serde(default, deserialize_with = "read_roots_field")]
    read_roots: Option<Vec<std::path::PathBuf>>,
}

/// A `readRoots` that is present is a list of paths: `null` or any other value is an error, so it
/// never passes for an absent one.
fn read_roots_field<'de, D: serde::Deserializer<'de>>(
    value: D,
) -> Result<Option<Vec<std::path::PathBuf>>, D::Error> {
    use serde::{de::Error, Deserialize};
    Vec::deserialize(value)
        .map(Some)
        .map_err(|e| D::Error::custom(format!("readRoots: {e}")))
}

/// Checks the folders of an `ask`.
fn check_read_roots(roots: &[std::path::PathBuf]) -> anyhow::Result<()> {
    for root in roots {
        anyhow::ensure!(
            root.is_absolute()
                && root.is_dir()
                && !root
                    .components()
                    .any(|c| c == std::path::Component::ParentDir),
            "readRoots: {root:?} is not the absolute path, with no `..`, of an existing folder"
        );
    }
    Ok(())
}

/// The sender label of an operator `send`. A caller's name is marked `(via operator)`, so it never
/// reads as a session's own identity. Control characters and the header separators `;`, `[` and `]`
/// become spaces, and the name is cut at 60 characters. Absent or blank: the operator itself.
fn operator_sender(args: &OperatorArgs) -> String {
    let name: String = args
        .sender
        .as_deref()
        .unwrap_or("")
        .chars()
        .map(|c| {
            if c.is_control() || matches!(c, ';' | '[' | ']') {
                ' '
            } else {
                c
            }
        })
        .take(60)
        .collect();
    match name.trim() {
        "" => "operator".to_owned(),
        name => format!("{name} (via operator)"),
    }
}

/// The most characters of an operator's text: the limit of a Codex and an OpenCode question and message too.
/// A question goes to the fork as one argument, which Linux caps at 128 KiB: 16000 characters are at most 64 KB.
const MAX_OPERATOR_CHARS: usize = 16_000;
/// Room for the JSON of the longest text, its characters escaped.
const MAX_OPERATOR_INPUT: u64 = 128 * 1024;

/// The `ask` request for an operator call: the model is the caller's, or the tool's default. A
/// fork that may read folders gets more time.
fn operator_ask_args(args: OperatorArgs) -> session_bridge_mcp::tools::AskArgs {
    let reads = args.read_roots.as_ref().is_some_and(|r| !r.is_empty());
    let timeout_s = if reads { 180 } else { 90 };
    session_bridge_mcp::tools::AskArgs {
        target: args.key,
        question: args.text,
        model: args.model,
        timeout_s: Some(timeout_s),
    }
}

async fn operator_output(action: OperatorAction) -> anyhow::Result<String> {
    use anyhow::Context;
    use session_bridge_mcp::{server::state_dir, sessions::discover_sessions, tools};
    use tokio::io::AsyncReadExt as _;

    let mut raw = String::new();
    // Not the blocking read: it would hold back `print_until_signal`.
    tokio::io::AsyncReadExt::take(tokio::io::stdin(), MAX_OPERATOR_INPUT + 1)
        .read_to_string(&mut raw)
        .await?;
    anyhow::ensure!(
        raw.len() as u64 <= MAX_OPERATOR_INPUT,
        "operator input exceeds 128 KiB"
    );
    let args: OperatorArgs = serde_json::from_str(&raw).context("invalid operator input")?;
    anyhow::ensure!(
        !args.key.is_empty()
            && !args.session_id.is_empty()
            && !args.text.trim().is_empty()
            && !args.text.contains('\0')
            && args.text.chars().count() <= MAX_OPERATOR_CHARS,
        "an exact key, a session id and 1 to {MAX_OPERATOR_CHARS} characters of text are required"
    );
    if let (OperatorAction::Ask, Some(roots)) = (action, &args.read_roots) {
        check_read_roots(roots)?;
    }

    let roots = Roots::system();
    let sessions = discover_sessions(&roots);
    let mut matches = sessions
        .iter()
        .filter(|s| s.key() == args.key && s.session_id() == args.session_id);
    let target = matches
        .next()
        .context("no live session matches the key and id")?;
    anyhow::ensure!(
        matches.next().is_none(),
        "multiple live sessions match the key and id"
    );
    match action {
        OperatorAction::Ask => {
            let state = state_dir(&|k| std::env::var(k).ok())?;
            let read_roots = args.read_roots.clone();
            let request = operator_ask_args(args);
            let asker = "local-operator:0";
            tools::ask_target(
                target,
                asker,
                &request,
                read_roots.as_deref(),
                &roots,
                &state,
            )
            .await
        }
        OperatorAction::Send => {
            let sender = operator_sender(&args);
            let request = tools::SendMessageArgs {
                target: args.key,
                message: args.text,
                timeout_s: None,
            };
            tools::send_target(target, &sender, None, &request, &roots).await
        }
    }
}

const NOTICES_SCHEMA_VERSION: u32 = 1;

#[derive(serde::Serialize)]
struct NoticesJson {
    schema_version: u32,
    notices: Vec<NoticeJson>,
}

#[derive(serde::Serialize)]
struct NoticeJson {
    seq: i64,
    at_ms: i64,
    repo: String,
    author_session: String,
    to_session: Option<String>,
    title: String,
    body: String,
    refs: Vec<String>,
}

impl From<session_bridge_mcp::store::Notice> for NoticeJson {
    fn from(n: session_bridge_mcp::store::Notice) -> Self {
        Self {
            seq: n.seq,
            at_ms: n.at_ms,
            repo: n.repo,
            author_session: n.author_session,
            to_session: n.to_session,
            title: n.title,
            body: n.body,
            refs: n.refs,
        }
    }
}

fn format_notice_lines(notices: &[session_bridge_mcp::store::Notice]) -> String {
    let lines: Vec<String> = notices
        .iter()
        .map(|n| {
            let at = chrono::DateTime::from_timestamp_millis(n.at_ms)
                .map_or_else(|| "??:??".to_string(), |t| t.format("%H:%M").to_string());
            format!(
                "{} {} UTC {}:{} {}",
                n.seq,
                at,
                short_profile(&n.author_profile),
                n.author_pid,
                n.title
            )
        })
        .collect();
    lines.join("\n")
}

/// `session-bridge notices`: the page of notices for the repository of `repo_dir` after
/// `after`, as text (one line per notice) or JSON. `None` on any internal error, so the
/// caller prints nothing and exits 0 (scripts call this).
fn notices_output(repo_dir: &str, after: u64, json: bool) -> Option<String> {
    let state = state_root(&|k| std::env::var(k).ok())?;
    let db = state.join("notices.db");
    if !db.exists() {
        return None;
    }
    let repo = repo_of(std::path::Path::new(repo_dir))?;
    let store = Store::open(&db).ok()?;
    // No author is excluded: the CLI shows the repository's whole log.
    let page = store
        .after(&repo.to_string_lossy(), i64::try_from(after).ok()?, ("", 0))
        .ok()?;
    if json {
        return serde_json::to_string(&page).ok();
    }
    Some(format_notice_lines(&page.notices))
}

/// `session-bridge notices --since-ms <ms>`: notices with `at_ms >= since_ms`, ordered by
/// `seq`, across all repositories or for one `repo_dir`. A missing `notices.db` (`ENOENT`)
/// returns an empty list; any other read or schema error is returned as `Err` so callers
/// distinguish empty from read failure.
fn notices_since_output(
    repo_dir: Option<&str>,
    since_ms: i64,
    json: bool,
) -> anyhow::Result<String> {
    use anyhow::Context;
    let repo_key = match repo_dir {
        Some(dir) => {
            let repo = repo_of(std::path::Path::new(dir))
                .with_context(|| format!("not a git repository: {dir}"))?;
            Some(repo.to_string_lossy().into_owned())
        }
        None => None,
    };
    let state = state_root(&|k| std::env::var(k).ok())
        .context("cannot determine session-bridge state directory")?;
    let db = state.join("notices.db");
    let notices = match std::fs::metadata(&db) {
        Ok(_) => {
            let store = Store::open_read_only(&db)
                .with_context(|| format!("failed to open {}", db.display()))?;
            store
                .since_ms(repo_key.as_deref(), since_ms)
                .with_context(|| format!("failed to query {}", db.display()))?
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Vec::new(),
        Err(e) => return Err(e).with_context(|| format!("failed to stat {}", db.display())),
    };
    if json {
        let out = NoticesJson {
            schema_version: NOTICES_SCHEMA_VERSION,
            notices: notices.into_iter().map(NoticeJson::from).collect(),
        };
        Ok(serde_json::to_string(&out)?)
    } else {
        Ok(format_notice_lines(&notices))
    }
}

fn main() -> anyhow::Result<()> {
    // Hooks are fail-open: a bad command line or a panic must exit 0 and print nothing,
    // so they never reach clap's own error handling or the default panic report.
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("hook")) {
        run_hook_fail_open();
    }
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("watch")) {
        run_watch_fail_open();
    }
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("fork-guard")) {
        run_fork_guard();
    }
    run()
}

/// Run `session-bridge hook <event>`; never returns, always exits 0, prints only hook output.
fn run_hook_fail_open() -> ! {
    std::panic::set_hook(Box::new(|_| {}));
    let _ = std::panic::catch_unwind(|| {
        if let Some(out) = hook_output() {
            use std::io::Write;
            let _ = writeln!(std::io::stdout(), "{out}");
        }
    });
    std::process::exit(0)
}

/// Run `session-bridge fork-guard [--no-reads | --read-root <abs>...]`; never returns. Exit 2 blocks the call,
/// with the reason on stderr. Only a call a fork may make exits 0, after it prints the change to
/// the call, if there is one. A panic blocks too.
fn run_fork_guard() -> ! {
    let goes_on = std::panic::catch_unwind(|| {
        use std::io::Write;
        let mut raw = Vec::new();
        // A part of an input does not parse, so a failed read ends as a denial.
        let _ = std::io::stdin().read_to_end(&mut raw);
        let verdict = match read_root_args(std::env::args_os().skip(2)) {
            Some(roots) => session_bridge_mcp::ask::fork_guard(&raw, roots.as_deref()),
            None => Err("this fork has a broken folder list: answer from what you know".into()),
        };
        match verdict {
            Ok(None) => true,
            // A change that does not arrive would leave the call as it is: that blocks.
            Ok(Some(change)) => {
                let mut out = std::io::stdout();
                writeln!(out, "{change}").and_then(|()| out.flush()).is_ok()
            }
            Err(reason) => {
                let _ = writeln!(std::io::stderr(), "{reason}");
                false
            }
        }
    });
    std::process::exit(if matches!(goes_on, Ok(true)) { 0 } else { 2 })
}

/// The limit in the arguments, or `None` when they are anything else: no argument is no limit,
/// `--no-reads` alone the empty list, and `--read-root <abs>` pairs the folders.
fn read_root_args(
    args: impl Iterator<Item = std::ffi::OsString>,
) -> Option<Option<Vec<std::path::PathBuf>>> {
    let mut args = args.peekable();
    if args.peek().is_none() {
        return Some(None);
    }
    if args.next_if(|flag| flag == "--no-reads").is_some() {
        return args.next().is_none().then(|| Some(Vec::new()));
    }
    let mut roots = Vec::new();
    while let Some(flag) = args.next() {
        let root = std::path::PathBuf::from(args.next()?);
        if flag != "--read-root" || !root.is_absolute() {
            return None;
        }
        roots.push(root);
    }
    Some(Some(roots))
}

/// Run `session-bridge watch`; never returns. Exit 2 with the notice text on stderr is the
/// deliberate wake; every other outcome, a panic included, exits 0 and prints nothing.
fn run_watch_fail_open() -> ! {
    std::panic::set_hook(Box::new(|_| {}));
    let woke = std::panic::catch_unwind(watch_output).ok().flatten();
    if let Some(text) = woke {
        use std::io::Write;
        let _ = writeln!(std::io::stderr(), "{text}");
        std::process::exit(2);
    }
    std::process::exit(0)
}

/// The notice text to wake the session with, or `None` for nothing.
fn watch_output() -> Option<String> {
    use session_bridge_mcp::wake::{wake_enabled, watch, Clock, WatchOutcome};
    let env = |k: &str| std::env::var(k).ok();
    if !wake_enabled(&env) {
        return None;
    }
    let mut raw = String::new();
    std::io::Read::read_to_string(&mut std::io::stdin().take(1024 * 1024 + 1), &mut raw).ok()?;
    if raw.len() > 1024 * 1024 {
        return None;
    }
    let input: HookInput = serde_json::from_str(&raw).ok()?;
    let roots = Roots::system();
    let pid = claude_pid_of(&roots, std::process::id())?;
    let profile = profile_of(std::env::var("CLAUDE_CONFIG_DIR").ok().as_deref());
    let state = state_root(&env)?;
    std::fs::create_dir_all(&state).ok()?;
    let store = Store::open(&state.join("notices.db")).ok()?;
    let clock = Clock {
        now_ms: &now_ms,
        sleep_ms: &|ms| std::thread::sleep(std::time::Duration::from_millis(ms)),
    };
    match watch(
        &input,
        (&profile, pid),
        &roots,
        &state,
        &store,
        &clock,
        &|| wake_enabled(&env),
    ) {
        WatchOutcome::Wake(text) => Some(text),
        WatchOutcome::Done => None,
    }
}

/// The text a hook prints, or `None` for nothing.
fn hook_output() -> Option<String> {
    #[cfg(debug_assertions)]
    if std::env::var_os("SESSION_BRIDGE_TEST_PANIC").is_some() {
        panic!("forced by SESSION_BRIDGE_TEST_PANIC");
    }
    let Command::Hook { event, harness } = Cli::try_parse().ok()?.command else {
        return None;
    };
    let mut raw = String::new();
    std::io::Read::read_to_string(&mut std::io::stdin().take(1024 * 1024 + 1), &mut raw).ok()?;
    if raw.len() > 1024 * 1024 {
        return None;
    }
    if harness == "codex" || harness == "opencode" || harness == "agy" {
        let state = state_root(&|k| std::env::var(k).ok())?;
        let db = state.join("notices.db");
        if event != "session-start" && !db.exists() {
            return (harness == "agy").then(|| "{}".into());
        }
        std::fs::create_dir_all(&state).ok()?;
        let store = Store::open(&db).ok()?;
        let roots = Roots::system();
        if harness == "opencode" {
            return session_bridge_mcp::opencode_hook::output(&raw, &event, &roots, &state, &store);
        }
        if harness == "agy" {
            return session_bridge_mcp::agy_hook::output(&raw, &event, &roots, &state, &store);
        }
        return session_bridge_mcp::codex_hook::output(&raw, &event, &roots, &state, &store);
    }
    match event.as_str() {
        "session-start" => session_start_output(&raw),
        "prompt" => trigger_output(&raw, "UserPromptSubmit"),
        "post-tool" => trigger_output(&raw, "PostToolUse"),
        _ => None,
    }
}

fn session_start_output(raw: &str) -> Option<String> {
    let input: HookInput = serde_json::from_str(raw).ok()?;
    let roots = Roots::system();
    let pid = claude_pid_of(&roots, std::process::id())?;
    let profile = profile_of(std::env::var("CLAUDE_CONFIG_DIR").ok().as_deref());
    let state = state_root(&|k| std::env::var(k).ok())?;
    std::fs::create_dir_all(&state).ok()?;
    let store = Store::open(&state.join("notices.db")).ok()?;
    let view = session_start(&input, (&profile, pid), &roots, &state, &store)?;
    Some(emit("SessionStart", &view))
}

/// `hook prompt` and `hook post-tool`. This runs on every tool call, so it stops before
/// touching anything when there is no notice store yet: no store open, no state write.
fn trigger_output(raw: &str, event: &str) -> Option<String> {
    let state = state_root(&|k| std::env::var(k).ok())?;
    let db = state.join("notices.db");
    if !db.exists() {
        return None;
    }
    let input: HookInput = serde_json::from_str(raw).ok()?;
    if input.agent_id.is_some() {
        return None;
    }
    let roots = Roots::system();
    let pid = claude_pid_of(&roots, std::process::id())?;
    let profile = profile_of(std::env::var("CLAUDE_CONFIG_DIR").ok().as_deref());
    let store = Store::open(&db).ok()?;
    let (text, line) = on_trigger_full(
        &input,
        (&profile, pid),
        &roots,
        &state,
        &store,
        now_ms(),
        &spawn_worker,
    )?;
    Some(emit_with_message(event, &text, line.as_deref()))
}

/// Upper bound on the fork cleanup a signalled `session-bridge call` waits for before it
/// exits. The OpenCode plugin's SIGTERM-to-SIGKILL grace is longer than this.
const SIGNAL_CLEANUP: std::time::Duration = std::time::Duration::from_secs(3);

/// Whether this process ignores SIGHUP, as `nohup` starts it.
fn sighup_ignored() -> bool {
    let status = std::fs::read_to_string("/proc/self/status").unwrap_or_default();
    status
        .lines()
        .find_map(|l| l.strip_prefix("SigIgn:"))
        .and_then(|mask| u64::from_str_radix(mask.trim(), 16).ok())
        .is_some_and(|mask| mask & 1 != 0)
}

/// The signals that ask this process to end; SIGHUP is a closed terminal, and stays ignored when
/// it was ignored at the start. They are caught from this call on. The future gives the name of
/// the first one.
fn stop_signal() -> std::io::Result<impl std::future::Future<Output = &'static str>> {
    use tokio::signal::unix::{signal, SignalKind};
    let mut term = signal(SignalKind::terminate())?;
    let mut int = signal(SignalKind::interrupt())?;
    let mut hup = (!sighup_ignored())
        .then(|| signal(SignalKind::hangup()))
        .transpose()?;
    Ok(async move {
        tokio::select! {
            _ = term.recv() => "SIGTERM",
            _ = int.recv() => "SIGINT",
            Some(_) = async { hup.as_mut()?.recv().await } => "SIGHUP",
        }
    })
}

/// `work`, raced against `stop_signal` (the OpenCode plugin sends SIGTERM on Esc and on its own
/// timeout). On a signal the future is dropped, which stops the fork of an ask and writes its
/// row. For an OpenCode ask it arms the fork cleanup (interrupt, then remove), and that cleanup
/// is awaited, at most `SIGNAL_CLEANUP`, before the error return makes the process exit non-zero.
/// The result is printed here, raced too: the signals stay caught, and a write to a pipe that
/// nobody reads never ends.
async fn print_until_signal(
    work: impl std::future::Future<Output = anyhow::Result<String>>,
) -> anyhow::Result<()> {
    use tokio::io::AsyncWriteExt as _;
    let mut stop = std::pin::pin!(stop_signal()?);
    let mut work = Box::pin(work);
    let outcome = tokio::select! {
        r = &mut work => r,
        name = &mut stop => Err(anyhow::anyhow!("stopped by {name}")),
    };
    drop(work);
    // Normal timeout/error exit must drain late creation too, before runtime shutdown.
    let cleaned = session_bridge_mcp::opencode_ask::await_fork_cleanups(SIGNAL_CLEANUP).await;
    anyhow::ensure!(
        cleaned,
        "{}; the OpenCode fork cleanup did not finish; a pending creation may remain",
        outcome
            .err()
            .map(|e| format!("{e:#}"))
            .unwrap_or_else(|| "tool completed".into())
    );
    let text = format!("{}\n", outcome?);
    let mut stdout = tokio::io::stdout();
    tokio::select! {
        r = async { stdout.write_all(text.as_bytes()).await?; stdout.flush().await } => Ok(r?),
        name = &mut stop => Err(anyhow::anyhow!("stopped by {name} before the result was read")),
    }
}

/// `session-bridge call`: the OpenCode entry to the shared tool bodies. The caller is the
/// `--opencode-caller` id only, validated against the discovered service; no environment or
/// state file can name an OpenCode identity. Listing works without a valid caller (no
/// `(you)` mark); every other tool refuses before any effect.
async fn call_output(tool: &str, opencode_caller: &str) -> anyhow::Result<String> {
    use anyhow::Context;
    use session_bridge_mcp::{
        opencode, opencode_api, server::state_dir, sessions::discover_sessions_all, tools,
    };
    use tokio::io::AsyncReadExt as _;
    anyhow::ensure!(
        [
            "list_sessions",
            "ask_session",
            "send_message",
            "post_notice"
        ]
        .contains(&tool),
        "unknown tool {tool:?}"
    );
    let mut raw = String::new();
    // Not the blocking read: it would hold back `print_until_signal`.
    tokio::io::AsyncReadExt::take(tokio::io::stdin(), 1024 * 1024 + 1)
        .read_to_string(&mut raw)
        .await
        .context("could not read tool arguments")?;
    anyhow::ensure!(raw.len() <= 1024 * 1024, "tool arguments exceed 1 MiB");
    let args: serde_json::Value = if raw.trim().is_empty() {
        serde_json::json!({})
    } else {
        serde_json::from_str(&raw).context("tool arguments are not valid JSON")?
    };
    let env = |k: &str| std::env::var(k).ok();
    let roots = Roots::system();
    let (sessions, notes) = discover_sessions_all(&roots, &env).await;
    let caller = match opencode_api::locate_opencode(&env) {
        Ok(bin) => {
            let api = opencode_api::CliApi {
                bin,
                timeout: std::time::Duration::from_secs(10),
            };
            opencode::opencode_caller(&sessions, &api, opencode_caller).await
        }
        Err(e) => Err(e.context("OpenCode caller cannot be validated")),
    };
    match tool {
        "list_sessions" => {
            let me = caller.as_ref().ok().copied();
            let args = serde_json::from_value(args).context("invalid list_sessions arguments")?;
            let mut out = tools::list_sessions(me, &sessions, &notes, args).await?;
            if let Err(e) = &caller {
                out.push_str(&format!("\nCaller identity unavailable: {e:#}"));
            }
            Ok(out)
        }
        "ask_session" => {
            let args = serde_json::from_value(args).context("invalid ask_session arguments")?;
            let caller = caller?;
            let state = state_dir(&env)?;
            tools::ask_session(caller, &sessions, &notes, args, &roots, &state).await
        }
        "send_message" => {
            let args = serde_json::from_value(args).context("invalid send_message arguments")?;
            let caller = caller?;
            let state = state_dir(&env)?;
            tools::send_message(caller, &sessions, &notes, args, &roots, &state).await
        }
        _ => {
            let args = serde_json::from_value(args).context("invalid post_notice arguments")?;
            let caller = caller?;
            let state = state_dir(&env)?;
            tools::post_notice(caller, &sessions, args, &roots, &state).await
        }
    }
}

fn prepare_mcp_line(line: &str, inline_lifecycle: &mut bool) -> String {
    let Ok(mut value) = serde_json::from_str::<serde_json::Value>(line) else {
        return line.to_owned();
    };
    let method = value.get("method").and_then(serde_json::Value::as_str);
    if method == Some("server/discover") {
        *inline_lifecycle = true;
    }
    if !*inline_lifecycle || value.get("id").is_none() {
        return line.to_owned();
    }
    let Some(message) = value.as_object_mut() else {
        return line.to_owned();
    };
    let params = message
        .entry("params")
        .or_insert_with(|| serde_json::json!({}));
    let Some(params) = params.as_object_mut() else {
        return line.to_owned();
    };
    let meta = params
        .entry("_meta")
        .or_insert_with(|| serde_json::json!({}));
    let Some(meta) = meta.as_object_mut() else {
        return line.to_owned();
    };
    meta.entry("io.modelcontextprotocol/protocolVersion")
        .or_insert_with(|| serde_json::json!("2026-07-28"));
    meta.entry("io.modelcontextprotocol/clientCapabilities")
        .or_insert_with(|| serde_json::json!({}));
    meta.entry(INLINE_CALLER_META)
        .or_insert_with(|| serde_json::json!(INLINE_CALLER));
    serde_json::to_string(&value).unwrap_or_else(|_| line.to_owned())
}

#[tokio::main(flavor = "multi_thread")]
async fn run() -> anyhow::Result<()> {
    match Cli::parse().command {
        Command::Serve => {
            use tokio::io::{AsyncBufReadExt, AsyncWriteExt};
            let (server_read, mut input_write) = tokio::io::duplex(64 * 1024);
            tokio::spawn(async move {
                let mut lines = tokio::io::BufReader::new(tokio::io::stdin()).lines();
                let mut inline_lifecycle = false;
                while let Ok(Some(line)) = lines.next_line().await {
                    let line = prepare_mcp_line(&line, &mut inline_lifecycle);
                    if input_write.write_all(line.as_bytes()).await.is_err()
                        || input_write.write_all(b"\n").await.is_err()
                    {
                        break;
                    }
                }
            });
            let (_, stdout) = stdio();
            let server = Bridge::new().serve((server_read, stdout)).await?;
            // After the handshake: until then a signal ends the process by its default action.
            let signal = stop_signal()?;
            let stop = server.cancellation_token();
            let ended = tokio::select! {
                r = server.waiting() => r.map(drop),
                _ = signal => Ok(()),
            };
            // Each running ask stops its fork before the process ends.
            stop.cancel();
            session_bridge_mcp::ask::await_running_asks(SIGNAL_CLEANUP).await;
            session_bridge_mcp::opencode_ask::await_fork_cleanups(SIGNAL_CLEANUP).await;
            // A return would wait for the thread that still reads stdin, with the signals caught.
            if let Err(e) = ended {
                diag::note(&format!("serve: {e}"));
                std::process::exit(1);
            }
            std::process::exit(0);
        }
        Command::Sessions { json } => {
            let (sessions, notes) =
                session_bridge_mcp::sessions::discover_sessions_all(&Roots::system(), &|k| {
                    std::env::var(k).ok()
                })
                .await;
            for note in &notes {
                eprintln!("note: {note}");
            }
            if json {
                let rows: Vec<_> = sessions.iter().map(|s| s.json_row()).collect();
                println!("{}", serde_json::to_string_pretty(&rows)?);
            } else {
                for s in sessions {
                    println!("{}", s.render(false));
                }
            }
        }
        Command::Notices {
            repo,
            all_repos,
            after,
            since_ms,
            json,
        } => {
            if let Some(since_ms) = since_ms {
                let repo_dir = if all_repos { None } else { repo.as_deref() };
                match notices_since_output(repo_dir, since_ms, json) {
                    Ok(out) => {
                        if !out.is_empty() {
                            println!("{out}");
                        }
                    }
                    Err(e) => {
                        eprintln!("session-bridge notices: {e:#}");
                        std::process::exit(2);
                    }
                }
            } else if let (Some(repo), Some(after)) = (repo.as_deref(), after) {
                if let Some(out) = notices_output(repo, after, json).filter(|o| !o.is_empty()) {
                    println!("{out}");
                }
            } else {
                eprintln!("session-bridge notices: invalid flag combination");
                std::process::exit(2);
            }
        }
        Command::Notice { seq } => {
            let state = session_bridge_mcp::server::state_dir(&|k| std::env::var(k).ok())?;
            let found = Store::open_read_only(&state.join("notices.db"))?.get_many(&[seq])?;
            let n = found.first().ok_or_else(|| {
                anyhow::anyhow!("no notice {seq}: it was never posted or is over 14 days old")
            })?;
            // Another session wrote it: no escape sequence may reach the terminal.
            let text = format!("{}\n\n{}\n\nRefs: {}", n.title, n.body, n.refs.join(", "))
                .replace(|c: char| c.is_control() && c != '\n' && c != '\t', " ");
            println!("{text}\n{}", session_bridge_mcp::deliver::AUTHORITY);
        }
        Command::Hook { .. } => {}
        Command::Watch | Command::ForkGuard => {}
        Command::Call {
            tool,
            opencode_caller,
        } => {
            if let Err(e) = print_until_signal(call_output(&tool, &opencode_caller)).await {
                diag::note(&format!("call: {e:#}"));
                std::process::exit(2);
            }
        }
        Command::Operator { action } => {
            if let Err(e) = print_until_signal(operator_output(action)).await {
                diag::note(&format!("operator: {e:#}"));
                std::process::exit(2);
            }
        }
        Command::Filter { profile, pid } => filter_cmd(&profile, pid).await,
        Command::CodexFilter { profile } => codex_filter_cmd(&profile).await,
        Command::OpencodeFilter { profile } => {
            if is_safe_component(&profile) && profile.starts_with("opencode-") {
                if let Some(state) = state_root(&|k| std::env::var(k).ok()) {
                    session_bridge_mcp::opencode_hook::settle_pending(&state, &profile);
                }
            }
        }
        Command::AgyWait { conversation } => {
            let state = session_bridge_mcp::server::state_dir(&|k| std::env::var(k).ok())?;
            let sleep = |ms| std::thread::sleep(std::time::Duration::from_millis(ms));
            println!(
                "{}",
                session_bridge_mcp::agy_send::wait(
                    &Roots::system(),
                    &state,
                    &conversation,
                    &sleep
                )?
            );
        }
        Command::AgyFilter { profile } => {
            if is_safe_component(&profile) && profile.starts_with("agy-") {
                if let Some(state) = state_root(&|k| std::env::var(k).ok()) {
                    session_bridge_mcp::agy_hook::settle_pending(&state, &profile);
                }
            }
        }
    }
    Ok(())
}
/// `session-bridge filter`: judge the pending notices of one endpoint. Silent and exit 0 on
/// any error. The profile becomes part of a file name, so an unsafe one stops here, before
/// it can reach `endpoint_path`. Every later early return drains the oldest batch of
/// `pending` into unfiltered verdicts and clears `worker_pid` (only when the endpoint state
/// file exists), so the notices are still delivered and a worker that could not run does
/// not look alive.
async fn filter_cmd(profile: &str, pid: u32) {
    if !is_safe_component(profile) {
        return;
    }
    // Without a state directory there is no endpoint state to drain into.
    let Some(state) = state_root(&|k| std::env::var(k).ok()) else {
        return;
    };
    let Ok(bin) = locate_claude(&|k| std::env::var(k).ok()) else {
        drain_unfiltered(&state, profile, pid, "no claude binary");
        return;
    };
    let db = state.join("notices.db");
    if !db.exists() {
        drain_unfiltered(&state, profile, pid, "notice store unavailable");
        return;
    }
    let Ok(store) = Store::open(&db) else {
        drain_unfiltered(&state, profile, pid, "notice store unavailable");
        return;
    };
    if let Err(e) = run_filter(&bin.to_string_lossy(), &state, &store, profile, pid).await {
        diag::note(&format!("filter: {e}"));
    }
}

async fn codex_filter_cmd(profile: &str) {
    if !is_safe_component(profile) || !profile.starts_with("codex-") {
        return;
    }
    let Some(state) = state_root(&|k| std::env::var(k).ok()) else {
        return;
    };
    let drain = |reason: &str| drain_unfiltered(&state, profile, 0, reason);
    let Some(target) = session_bridge_mcp::codex::discover_codex(&Roots::system())
        .into_iter()
        .find(|e| e.storage_profile() == profile)
    else {
        drain("Codex receiver no longer loaded");
        return;
    };
    let bin = match session_bridge_mcp::codex_process::locate_codex(&|k| std::env::var(k).ok()) {
        Ok(b) => b,
        Err(_) => {
            drain("no Codex binary");
            return;
        }
    };
    let store = match Store::open(&state.join("notices.db")) {
        Ok(s) => s,
        Err(_) => {
            drain("Codex notice store unavailable");
            return;
        }
    };
    let timeout = session_bridge_mcp::filter::filter_timeout(
        std::env::var("SESSION_BRIDGE_FILTER_TIMEOUT_S")
            .ok()
            .as_deref(),
    );
    if let Err(e) =
        session_bridge_mcp::filter::run_codex_filter(&bin, &state, &store, &target, timeout).await
    {
        diag::note(&format!("Codex filter: {e}"));
        drain("Codex filter failed");
    }
}

#[cfg(test)]
mod mcp_input_tests {
    use super::prepare_mcp_line;

    #[test]
    fn discovers_without_meta_are_upgraded_for_inline_lifecycle() {
        let mut inline = false;
        let line = r#"{"jsonrpc":"2.0","id":0,"method":"server/discover","params":{}}"#;
        let actual: serde_json::Value =
            serde_json::from_str(&prepare_mcp_line(line, &mut inline)).unwrap();
        assert!(inline);
        assert_eq!(
            actual["params"]["_meta"]["io.modelcontextprotocol/protocolVersion"],
            "2026-07-28"
        );
        assert_eq!(
            actual["params"]["_meta"]["io.github.mareurs/sessionBridgeCaller"],
            "copilot-agent-host"
        );
    }

    #[test]
    fn standard_initialize_lifecycle_is_unchanged() {
        let mut inline = false;
        let line = r#"{"jsonrpc":"2.0","id":0,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"claude","version":"1"}}}"#;
        assert_eq!(prepare_mcp_line(line, &mut inline), line);
        assert!(!inline);
    }

    #[test]
    fn discovers_without_params_are_upgraded_for_inline_lifecycle() {
        let mut inline = false;
        let line = r#"{"jsonrpc":"2.0","id":0,"method":"server/discover"}"#;
        let actual: serde_json::Value =
            serde_json::from_str(&prepare_mcp_line(line, &mut inline)).unwrap();
        assert!(inline);
        assert_eq!(
            actual["params"]["_meta"]["io.modelcontextprotocol/protocolVersion"],
            "2026-07-28"
        );
    }
}

#[cfg(test)]
mod operator_tests {
    use super::{operator_ask_args, operator_sender, OperatorArgs};

    fn parsed(json: &str) -> OperatorArgs {
        serde_json::from_str(json).unwrap()
    }

    #[test]
    fn operator_send_without_sender_signs_as_the_operator() {
        let args = parsed(r#"{"key":"k","sessionId":"s","text":"t"}"#);
        assert_eq!(operator_sender(&args), "operator");
    }

    #[test]
    fn operator_send_signs_as_the_named_sender() {
        let args = parsed(r#"{"key":"k","sessionId":"s","text":"t","sender":"  investigator "}"#);
        assert_eq!(operator_sender(&args), "investigator (via operator)");
    }

    #[test]
    fn operator_send_strips_header_separators_and_control_characters() {
        let args = parsed(r#"{"key":"k","sessionId":"s","text":"t","sender":"a;b]c[d\ne"}"#);
        assert_eq!(operator_sender(&args), "a b c d e (via operator)");
    }

    #[test]
    fn operator_send_cuts_a_long_sender_at_sixty_characters() {
        let long = "x".repeat(200);
        let json = format!(r#"{{"key":"k","sessionId":"s","text":"t","sender":"{long}"}}"#);
        let label = operator_sender(&parsed(&json));
        assert_eq!(label, format!("{} (via operator)", "x".repeat(60)));
    }

    #[test]
    fn operator_send_with_only_separators_signs_as_the_operator() {
        let args = parsed(r#"{"key":"k","sessionId":"s","text":"t","sender":" ; [] "}"#);
        assert_eq!(operator_sender(&args), "operator");
    }

    #[test]
    fn operator_send_with_blank_sender_signs_as_the_operator() {
        let args = parsed(r#"{"key":"k","sessionId":"s","text":"t","sender":"   "}"#);
        assert_eq!(operator_sender(&args), "operator");
    }

    #[test]
    fn operator_ask_args_pass_the_model() {
        let args: OperatorArgs = serde_json::from_str(
            r#"{"key":"k","sessionId":"s","text":"q","model":"claude-opus-5-5"}"#,
        )
        .unwrap();
        let ask = operator_ask_args(args);
        assert_eq!(ask.model.as_deref(), Some("claude-opus-5-5"));
        assert_eq!(ask.timeout_s, Some(90));
        assert_eq!(ask.target, "k");
        assert_eq!(ask.question, "q");
    }

    #[test]
    fn operator_ask_args_without_model_leave_it_unset() {
        let args: OperatorArgs =
            serde_json::from_str(r#"{"key":"k","sessionId":"s","text":"q"}"#).unwrap();
        let ask = operator_ask_args(args);
        assert_eq!(ask.model, None);
        assert_eq!(ask.timeout_s, Some(90));
    }

    #[test]
    fn operator_ask_with_roots_waits_180_s() {
        let with = parsed(r#"{"key":"k","sessionId":"s","text":"q","readRoots":["/tmp"]}"#);
        assert_eq!(operator_ask_args(with).timeout_s, Some(180));
        let none = parsed(r#"{"key":"k","sessionId":"s","text":"q","readRoots":[]}"#);
        assert_eq!(operator_ask_args(none).timeout_s, Some(90));
        let without = parsed(r#"{"key":"k","sessionId":"s","text":"q"}"#);
        assert_eq!(operator_ask_args(without).timeout_s, Some(90));
    }
}
