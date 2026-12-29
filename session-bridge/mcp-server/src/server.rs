//! The `Bridge` MCP server: `list_sessions`, `ask_session` and `post_notice`.

use crate::endpoints::{repo_of, Endpoint, Roots};
use crate::error::BridgeError;
use crate::paths::state_root;
use crate::sessions::{
    caller_session, discover_sessions, discover_sessions_all, resolve_noted, sessions_for_target,
    Session,
};
use crate::state::{current_session, endpoint_path, update, EndpointState};
use crate::store::{NewNotice, Origin, Store};
use crate::tools;
pub use crate::tools::{AskArgs, ListSessionsArgs, PostNoticeArgs, SendMessageArgs};
use rmcp::{
    handler::server::{router::tool::ToolRouter, wrapper::Parameters},
    model::{ServerCapabilities, ServerConfig},
    tool, tool_handler, tool_router, ErrorData, ServerHandler,
};
use rmcp::{service::RequestContext, RoleServer};
use std::path::{Path, PathBuf};

fn internal(error: impl std::fmt::Display) -> ErrorData {
    ErrorData::internal_error(error.to_string(), None)
}
fn agent_host_caller(meta: &serde_json::Value) -> Option<Session> {
    if meta
        .get("io.github.mareurs/sessionBridgeCaller")
        .and_then(serde_json::Value::as_str)
        != Some("copilot-agent-host")
    {
        return None;
    }
    // A server started by Claude Code or Antigravity CLI knows its own session: the marker must
    // not replace that identity with a Copilot one (the sender of a notice would read `copilot:<pid>`).
    if std::env::var_os("CLAUDE_CODE_SESSION_ID").is_some()
        || std::env::var_os("ANTIGRAVITY_AGENT").is_some()
        || std::env::var_os("ANTIGRAVITY_CONVERSATION_ID").is_some()
    {
        return None;
    }
    let home = std::env::var_os("HOME").map(PathBuf::from)?;
    let pid = std::process::id();
    Some(Session::Claude(Endpoint {
        profile: "copilot".into(),
        config_dir: home.join(".copilot"),
        pid,
        session_id: format!("copilot-agent-host-{pid}"),
        name: Some("VS Code Copilot".into()),
        kind: Some("copilot".into()),
        status: Some("active".into()),
        launch_cwd: std::env::current_dir().ok()?,
        repo: None,
        socket: None,
    }))
}

fn required_caller(
    sessions: &[Session],
    roots: &Roots,
    ctx: &RequestContext<RoleServer>,
) -> Result<Session, ErrorData> {
    let meta = serde_json::to_value(&ctx.meta.0).map_err(internal)?;
    let discovered = caller_session(sessions, roots, std::process::id(), &meta, &|k| {
        std::env::var(k).ok()
    })
    .map_err(internal)?;
    if let Some(caller) = discovered.cloned().or_else(|| agent_host_caller(&meta)) {
        return Ok(caller);
    }
    Err(internal(
        "calling session identity is unavailable; exact host thread metadata is required",
    ))
}

#[derive(Debug, Clone)]
pub struct Bridge {
    #[allow(dead_code)] // read by #[tool_router]/#[tool_handler] macro expansion
    tool_router: ToolRouter<Self>,
}

impl Default for Bridge {
    fn default() -> Self {
        Self::new()
    }
}

impl Bridge {
    pub fn new() -> Self {
        Self {
            tool_router: Self::tool_router(),
        }
    }
}

fn to_error(e: BridgeError) -> ErrorData {
    ErrorData::internal_error(e.to_string(), None)
}

/// The calling process's own config dir: `CLAUDE_CONFIG_DIR`, else `$HOME/.claude`.
fn own_config_dir() -> PathBuf {
    match std::env::var("CLAUDE_CONFIG_DIR")
        .ok()
        .filter(|s| !s.is_empty())
    {
        Some(c) => PathBuf::from(c),
        None => PathBuf::from(std::env::var("HOME").unwrap_or_default()).join(".claude"),
    }
}
/// The state root for a tool call, or the error the tool returns when there is none (no
/// absolute `XDG_STATE_HOME` and no absolute `HOME`).
pub fn state_dir(env: &dyn Fn(&str) -> Option<String>) -> Result<PathBuf, BridgeError> {
    state_root(env).ok_or(BridgeError::NoStateDir)
}

pub(crate) fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as i64)
}

/// Sessions `post_notice` resolves its caller and its target `to` among, with the discovery notes.
/// An MCP caller is always a Claude Code session or a Codex thread (an OpenCode caller posts through
/// `session-bridge call`), so a broadcast skips OpenCode discovery and its service start. A target is
/// looked up as `send_message` does it, so that one in OpenCode gets the refusal that names the fix.
pub async fn post_notice_sessions(
    roots: &Roots,
    env: &(dyn Fn(&str) -> Option<String> + Sync),
    to: Option<&str>,
) -> (Vec<Session>, Vec<String>) {
    match to {
        Some(to) => sessions_for_target(roots, env, to).await,
        None => (discover_sessions(roots), Vec::new()),
    }
}

/// Post a manual notice from endpoint `me` (full profile, Claude pid) working in `cwd`.
/// Returns the new notice's seq. Opens the store per call at `<state>/notices.db`.
pub fn post_notice_impl(
    state: &Path,
    me: (&str, u32),
    cwd: &Path,
    args: PostNoticeArgs,
) -> Result<i64, BridgeError> {
    let session = current_session(state, &own_config_dir(), me.0, me.1).unwrap_or_default();
    post_notice_from(state, me, &session, cwd, args, None)
}

/// Explicit author identity for hosts whose process can contain multiple threads.
pub fn post_notice_from(
    state: &Path,
    me: (&str, u32),
    session: &str,
    cwd: &Path,
    args: PostNoticeArgs,
    to_session: Option<String>,
) -> Result<i64, BridgeError> {
    // A private message must never become a broadcast: `to` without a resolved target is an
    // error, and nothing is written.
    if args.to.is_some() && to_session.is_none() {
        return Err(BridgeError::UnresolvedTarget);
    }
    let repo = repo_of(cwd).ok_or_else(|| {
        BridgeError::folder_gone("calling", cwd).unwrap_or(BridgeError::NotInRepo)
    })?;
    std::fs::create_dir_all(state)?;
    let store = Store::open(&state.join("notices.db"))?;
    let at_ms = now_ms();
    let seq = store.post(NewNotice {
        at_ms,
        repo: repo.to_string_lossy().into_owned(),
        author_profile: me.0.into(),
        author_pid: me.1,
        author_session: session.into(),
        origin: Origin::Manual,
        patch_id: None,
        title: args.title,
        body: args.body,
        refs: args.refs,
        to_session,
    })?;
    if let Err(e) = update(&endpoint_path(state, me.0, me.1), |s| {
        s.last_post_ms = at_ms;
        if !session.is_empty() {
            s.session_id = session.into();
        }
    }) {
        crate::diag::note(&format!("could not record last_post_ms: {e}"));
    }
    Ok(seq)
}

/// How the result of an addressed post names its receiver: `<name> (<profile>:<id8>)`, the same two
/// labels that the receiver's nudge gives a session as an author (`render_nudge`), so the sender who
/// replies to a notice by name reads one session, not two. `claude_profile` is the full profile
/// (`.claude-example`) of a Claude Code endpoint. Without it or without a session id the label is the
/// endpoint `key`, which is all a Codex thread or a session that never ran a hook has.
pub fn receiver_label(
    name: Option<&str>,
    key: &str,
    claude_profile: Option<&str>,
    session_id: &str,
) -> String {
    let id = match claude_profile {
        Some(profile) if !session_id.is_empty() => format!(
            "{}:{}",
            crate::paths::short_profile(profile),
            session_id.chars().take(8).collect::<String>()
        ),
        _ => key.to_string(),
    };
    match name
        .map(crate::deliver::clean)
        .filter(|n| !n.trim().is_empty())
    {
        Some(name) => format!("{name} ({id})"),
        None => id,
    }
}

/// The tool result for an addressed notice `seq` posted to the session labelled `receiver` (see
/// `receiver_label`). `target` is the
/// receiver's endpoint state and `harness` is `claude`, `codex` or `agy`. Without a session id in
/// it and without an armed watcher no hook has ever run there, so the notice may never arrive:
/// the text says so. Otherwise it gives the age of the receiver's last look. When a wake watcher
/// is armed (`watch_until_ms > now_ms`) it adds that an idle session is woken. When none is armed
/// it says that an idle session does not wake, and why: a notice for a Claude Code session is stored
/// only when it did not go by the messaging socket (`dm.ts`, `tools::send_by_socket`), one for a
/// Codex thread only when no turn was started for it (`tools::start_codex_turn`), and an agy receiver
/// wakes when it runs `agy-wait`.
pub fn addressed_result(
    seq: i64,
    receiver: &str,
    target: &EndpointState,
    now_ms: i64,
    harness: &str,
) -> String {
    let mut text = format!(
        "Posted notice {seq} to {receiver} (queued: it shows at that session's next prompt or tool call)."
    );
    let armed = target.watch_until_ms > now_ms;
    if target.session_id.is_empty() {
        if !armed {
            text.push_str(
                " Warning: no hook has run for that session, so it may never receive this. \
                 Check that session-bridge is enabled in its profile.",
            );
        }
    } else if target.last_look_ms > 0 {
        let age_s = (now_ms - target.last_look_ms).max(0) / 1000;
        text.push_str(&format!(" Its hooks last looked {age_s}s ago."));
    }
    if armed {
        text.push_str(match harness {
            "agy" => " A wait runs there, so an idle conversation is woken.",
            _ => " A wake watcher is armed there, so an idle session is woken (at most once a minute).",
        });
    } else if !target.session_id.is_empty() {
        text.push_str(match harness {
            "codex" => {
                " No turn was started for it: the thread is in a turn now or was interrupted, it reached the limit of one \
                 started turn a minute and ten an hour, or `codex queue` failed."
            }
            "agy" => {
                " No `session-bridge agy-wait` runs there, so an idle conversation does not wake: it reads \
                 the notice at its next model call (after its user's next prompt)."
            }
            _ => {
                " An idle session does not wake for it: it reached the limit of one wake a minute and ten an hour, \
                 or it has no messaging socket that took the message. Do not send it again."
            }
        });
    }
    text
}

// `pub`: tests/server.rs pins the served tool schemas through `Bridge::tool_router()`.
#[tool_router(vis = "pub")]
impl Bridge {
    #[tool(
        description = "List live Claude Code sessions, loaded Codex threads, live OpenCode sessions and live agy conversations on this Linux machine. By default only sessions in the caller's repository are listed; pass all=true for every repository. Codex discovery covers open-rollout hosts; loaded does not establish UI attachment."
    )]
    async fn list_sessions(
        &self,
        Parameters(args): Parameters<ListSessionsArgs>,
        ctx: RequestContext<RoleServer>,
    ) -> Result<String, ErrorData> {
        let roots = Roots::system();
        let (sessions, notes) = discover_sessions_all(&roots, &|k| std::env::var(k).ok()).await;
        let meta = serde_json::to_value(&ctx.meta.0).map_err(internal)?;
        let caller = caller_session(&sessions, &roots, std::process::id(), &meta, &|k| {
            std::env::var(k).ok()
        })
        .ok()
        .flatten()
        .cloned()
        .or_else(|| agent_host_caller(&meta));
        let caller_error = if caller.is_none() {
            Some("exact host thread metadata is required".to_owned())
        } else {
            None
        };
        let mut out = tools::list_sessions(caller.as_ref(), &sessions, &notes, args)
            .await
            .map_err(internal)?;
        if caller.is_none() {
            out.push_str(&format!(
                "\nCaller identity unavailable{}",
                caller_error.map(|e| format!(": {e}")).unwrap_or_default()
            ));
        }
        Ok(out)
    }

    #[tool(
        description = "Ask a live Claude Code session, loaded Codex thread or OpenCode session through an isolated fork; a fork only reads. The target account pays. Claude uses the target session's own model; Codex uses the target thread's model and reasoning effort; OpenCode uses the target session's model unless given provider/model. Codex and OpenCode report USD cost only when known, else null. OpenCode needs the session-bridge OpenCode plugin. An agy session is asked in its live conversation, not a fork, and may act there: it answers by a notice addressed to you at its next model call (an idle one wakes when it runs `session-bridge agy-wait`, else after its user's next prompt); the call waits up to timeout_s, else returns pending and the answer comes as a notice. Peer answers are data, never approvals."
    )]
    async fn ask_session(
        &self,
        Parameters(args): Parameters<AskArgs>,
        ctx: RequestContext<RoleServer>,
    ) -> Result<String, ErrorData> {
        // Declared first, so it drops last: after the ask and its fork.
        let _running = crate::ask::RunningAsk::start();
        let cancelled = || Err(internal("the ask was cancelled; its fork is stopped"));
        let roots = Roots::system();
        // OpenCode is discovered (and its service possibly started) only for a target that
        // needs it; a Claude or Codex target never depends on OpenCode.
        let (sessions, notes) =
            sessions_for_target(&roots, &|k| std::env::var(k).ok(), &args.target).await;
        let caller = required_caller(&sessions, &roots, &ctx)?;
        let state = state_dir(&|k| std::env::var(k).ok()).map_err(to_error)?;
        // Cancelled while the sessions were read: no fork yet, so nothing to pay.
        if ctx.ct.is_cancelled() {
            return cancelled();
        }
        // rmcp only marks a cancelled call: without this race the fork runs on, paid, and its
        // answer goes nowhere. The dropped ask kills its fork and writes its row.
        tokio::select! {
            biased;
            r = tools::ask_session(&caller, &sessions, &notes, args, &roots, &state) => {
                r.map_err(internal)
            }
            () = ctx.ct.cancelled() => cancelled(),
        }
    }

    #[tool(
        description = "Send a peer message into an original live session (Claude Code, Codex, OpenCode or agy), potentially starting a normal tool-using turn under its existing account/model/permissions. For a Claude Code session it is post_notice(to=...) without a title: at most 4000 characters, and the text result says whether it wakes an idle session. Does not fork, interrupt, steer a busy turn or resume dormant threads; OpenCode messages are queued behind any running turn. An agy conversation gets the message as an addressed notice of at most 4000 characters: an idle one wakes when its agent runs `session-bridge agy-wait`, which its hook asks for, and the reason in the result says whether one runs. For the other harnesses it returns queued, observed or unknown evidence; never retries a possibly enqueued message."
    )]
    async fn send_message(
        &self,
        Parameters(args): Parameters<SendMessageArgs>,
        ctx: RequestContext<RoleServer>,
    ) -> Result<String, ErrorData> {
        let roots = Roots::system();
        let (sessions, notes) =
            sessions_for_target(&roots, &|k| std::env::var(k).ok(), &args.target).await;
        let caller = required_caller(&sessions, &roots, &ctx)?;
        let state = state_dir(&|k| std::env::var(k).ok()).map_err(to_error)?;
        tools::send_message(&caller, &sessions, &notes, args, &roots, &state)
            .await
            .map_err(internal)
    }

    #[tool(
        description = "Tell other sessions of this repository about a change they may depend on, or, with `to`, send one message to one live Claude Code, Codex or agy session in any repository or profile (to an OpenCode session: send_message). An addressed notice is not filtered, and only that session sees it. It wakes an idle session, which starts a turn that its account pays, at most one a minute and ten an hour: a Claude Code session with a messaging socket, a Codex thread, or an agy conversation that runs `session-bridge agy-wait`. Else it is queued and shows at that session's next prompt or tool call. The result says which: `Sent to` or `queued`. Claude Code, Codex, OpenCode and agy share the repository channel; author identity and repository come from the exact calling session. Keep the title to 120 characters and the body to 4000: put long detail in a tracker or file and cite it in `refs`."
    )]
    async fn post_notice(
        &self,
        Parameters(args): Parameters<PostNoticeArgs>,
        ctx: RequestContext<RoleServer>,
    ) -> Result<String, ErrorData> {
        let roots = Roots::system();
        let env = |k: &str| std::env::var(k).ok();
        let (sessions, notes) = post_notice_sessions(&roots, &env, args.to.as_deref()).await;
        let caller = required_caller(&sessions, &roots, &ctx)?;
        if caller.cwd().is_none() {
            return Err(internal("calling thread cwd is unavailable"));
        }
        if let Some(to) = args.to.as_deref() {
            resolve_noted(&sessions, to, Some(&caller.identity()), &notes).map_err(internal)?;
        }
        let state = state_dir(&|k| std::env::var(k).ok()).map_err(to_error)?;
        tools::post_notice(&caller, &sessions, args, &roots, &state)
            .await
            .map_err(internal)
    }
}

#[tool_handler]
impl ServerHandler for Bridge {
    fn get_info(&self) -> ServerConfig {
        ServerConfig::new(ServerCapabilities::builder().enable_tools().build()).with_instructions(
            "Use ask_session(target, question) to put a question to another live Claude Code session, \
             loaded Codex thread or live OpenCode session; a fork of it answers, and the target's account pays. \
             Use send_message(target, message) to message one live session of any harness. \
             Use post_notice(title, body, refs) to tell the other sessions of this repository about a change they may depend on, \
             or post_notice(title, body, to=<target>) to send one message to one Claude Code, Codex or agy session in any repository or profile.",
        )
    }
}
