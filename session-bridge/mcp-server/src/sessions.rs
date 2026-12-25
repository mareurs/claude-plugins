//! Unified routing while retaining legacy Claude addresses and storage.
use crate::{
    agy::{agy_summary, discover_agy, AgyEndpoint},
    codex::{discover_codex, is_thread_id, CodexEndpoint},
    endpoints::{claude_pid_of, discover, repo_of, Endpoint, Roots},
    opencode::{discover_opencode_system, OpenCodeEndpoint, ServiceNotRunning},
    opencode_api::locate_opencode,
    paths::profile_matches,
};
use anyhow::{anyhow, Result};
use serde_json::Value;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone)]
pub enum Session {
    Claude(Endpoint),
    Codex(CodexEndpoint),
    OpenCode(OpenCodeEndpoint),
    Agy(AgyEndpoint),
}
impl Session {
    pub fn key(&self) -> String {
        match self {
            Self::Claude(e) => e.key(),
            Self::Codex(e) => e.key(),
            Self::OpenCode(e) => e.key(),
            Self::Agy(e) => e.key(),
        }
    }
    pub fn identity(&self) -> String {
        match self {
            Self::Claude(e) => format!(
                "claude:{}:{}:{}",
                e.config_dir.display(),
                e.pid,
                e.session_id
            ),
            Self::Codex(e) => e.key(),
            Self::OpenCode(e) => e.key(),
            Self::Agy(e) => e.key(),
        }
    }
    /// Codex uses logical PID zero, since the hashed profile already identifies a complete
    /// home/thread. This keeps self-exclusion/cursors stable when a daemon restarts.
    pub fn storage_id(&self) -> (String, u32) {
        match self {
            Self::Claude(e) => (e.profile.clone(), e.pid),
            Self::Codex(e) => (e.storage_profile(), 0),
            Self::OpenCode(e) => (e.storage_profile(), 0),
            Self::Agy(e) => (e.storage_profile(), 0),
        }
    }
    pub fn session_id(&self) -> &str {
        match self {
            Self::Claude(e) => &e.session_id,
            Self::Codex(e) => &e.session_id,
            Self::OpenCode(e) => &e.session_id,
            Self::Agy(e) => &e.session_id,
        }
    }
    /// The harness name that `list_sessions` prints: `claude`, `codex`, `opencode` or `agy`.
    pub fn harness(&self) -> &'static str {
        match self {
            Self::Claude(_) => "claude",
            Self::Codex(_) => "codex",
            Self::OpenCode(_) => "opencode",
            Self::Agy(_) => "agy",
        }
    }

    /// The registry name of the session (an OpenCode session's title), if it has one.
    pub fn name(&self) -> Option<&str> {
        match self {
            Self::Claude(e) => e.name.as_deref(),
            Self::Codex(e) => e.name.as_deref(),
            Self::OpenCode(e) => e.title.as_deref(),
            Self::Agy(_) => None,
        }
    }
    pub fn cwd(&self) -> Option<&Path> {
        match self {
            Self::Claude(e) => Some(&e.launch_cwd),
            Self::Codex(e) => e.cwd.as_deref(),
            Self::OpenCode(e) => e.directory.as_deref(),
            Self::Agy(e) => Some(&e.cwd),
        }
    }
    /// One `sessions --json` row. `config_dir` is the Claude or Codex profile dir, or the
    /// OpenCode or agy data dir; callers read `harness` to pick a transcript reader.
    /// `name` and `status` match what `list_sessions` prints, and are null when unknown (an agy
    /// conversation has neither).
    pub fn json_row(&self) -> Value {
        let (harness, pid, dir) = match self {
            Session::Claude(e) => ("claude", e.pid, &e.config_dir),
            Session::Codex(e) => ("codex", e.pid, &e.config_dir),
            Session::OpenCode(e) => ("opencode", 0, &e.data_dir),
            Session::Agy(e) => ("agy", e.pid, &e.data_dir),
        };
        let agy = match self {
            Session::Agy(e) => agy_summary(&e.data_dir, &e.session_id),
            _ => (None, None),
        };
        let status = match self {
            Session::Claude(e) => e.status.clone(),
            Session::Codex(_) => Some("loaded".into()),
            Session::OpenCode(e) => Some(if e.running { "running" } else { "idle" }.into()),
            Session::Agy(_) => agy.1,
        };
        let name = match self {
            Session::Agy(_) => agy.0,
            _ => self.name().map(String::from),
        };
        serde_json::json!({
            "key": self.key(),
            "harness": harness,
            "pid": pid,
            "config_dir": dir,
            "session_id": self.session_id(),
            "cwd": self.cwd(),
            "name": name,
            "status": status,
        })
    }

    /// One line of `list_sessions`. It leaves out what the line says already: the profile, the data
    /// directory and the process of a Codex or agy session (its key names it), the usual kind
    /// `interactive`, and a cwd that is the repository. `uds=` stays the last field: `dm-core.ts`
    /// reads it there.
    pub fn render(&self, you: bool) -> String {
        let (name, status, cwd) = match self {
            Self::Claude(e) => (e.name.clone(), e.status.clone(), Some(&e.launch_cwd)),
            Self::Codex(e) => (e.name.clone(), Some("loaded".into()), e.cwd.as_ref()),
            Self::OpenCode(e) => {
                let status = if e.running { "running" } else { "idle" };
                (e.title.clone(), Some(status.into()), e.directory.as_ref())
            }
            Self::Agy(e) => {
                let (name, status) = agy_summary(&e.data_dir, &e.session_id);
                (name, status, Some(&e.cwd))
            }
        };
        let or_dash = |s: Option<&str>| clean(s.unwrap_or("-"));
        let mut line = format!(
            "{}{} harness={} session={} name={}",
            clean(&self.key()),
            if you { " (you)" } else { "" },
            self.harness(),
            self.session_id(),
            or_dash(name.as_deref()),
        );
        if let Self::Claude(e) = self {
            if let Some(kind) = e.kind.as_deref().filter(|k| *k != "interactive") {
                line.push_str(&format!(" kind={}", clean(kind)));
            }
        }
        line.push_str(&format!(" status={}", or_dash(status.as_deref())));
        let repo = cwd.and_then(|c| repo_of(c));
        if cwd != repo.as_ref() || cwd.is_none() {
            let cwd = cwd.map(|c| c.to_string_lossy());
            line.push_str(&format!(" cwd={}", or_dash(cwd.as_deref())));
        }
        let repo = repo.as_ref().map(|r| r.to_string_lossy());
        line.push_str(&format!(" repo={}", or_dash(repo.as_deref())));
        if let Self::Claude(e) = self {
            if let Some(socket) = &e.socket {
                line.push_str(&format!(" uds={}", clean(&socket.to_string_lossy())));
            }
        }
        line
    }
}
/// Split `sessions` into those whose repository is `repo` and those that are not.
/// A session without a cwd, or whose cwd is in no git repository, counts as "elsewhere",
/// because nothing proves it works in `repo`. `repo_of` runs once per session.
pub fn split_by_repo<'a>(
    sessions: &'a [Session],
    repo: &Path,
    repo_for: &dyn Fn(&Path) -> Option<PathBuf>,
) -> (Vec<&'a Session>, Vec<&'a Session>) {
    sessions.iter().partition(|s| {
        s.cwd()
            .and_then(repo_for)
            .is_some_and(|r| r.as_path() == repo)
    })
}

fn clean(s: &str) -> String {
    s.chars()
        .map(|c| {
            if c.is_control() || c == '\u{2028}' || c == '\u{2029}' {
                ' '
            } else {
                c
            }
        })
        .collect()
}
pub fn discover_sessions(roots: &Roots) -> Vec<Session> {
    discover(roots)
        .into_iter()
        .map(Session::Claude)
        .chain(discover_codex(roots).into_iter().map(Session::Codex))
        .chain(discover_agy(roots).into_iter().map(Session::Agy))
        .collect()
}
/// Claude and Codex (synchronous) plus OpenCode (service API; listing never starts it). An
/// OpenCode failure is a discovery note, never an error: the other harnesses are still listed.
pub async fn discover_sessions_all(
    roots: &Roots,
    env: &(dyn Fn(&str) -> Option<String> + Sync),
) -> (Vec<Session>, Vec<String>) {
    let mut sessions = discover_sessions(roots);
    let mut notes = Vec::new();
    add_opencode(&mut sessions, &mut notes, env, false).await;
    (sessions, notes)
}

/// Overall deadline for one OpenCode discovery (probe, optional start, listing, lookups).
pub const OPENCODE_DISCOVERY_DEADLINE: std::time::Duration = std::time::Duration::from_secs(15);

/// True when OpenCode is simply not installed: no explicit override is set and the binary is
/// not on PATH. A set but invalid `SESSION_BRIDGE_OPENCODE_BIN` is not absence.
fn opencode_absent(env: &(dyn Fn(&str) -> Option<String> + Sync)) -> bool {
    env("SESSION_BRIDGE_OPENCODE_BIN").is_none_or(|s| s.is_empty()) && locate_opencode(env).is_err()
}

async fn add_opencode(
    sessions: &mut Vec<Session>,
    notes: &mut Vec<String>,
    env: &(dyn Fn(&str) -> Option<String> + Sync),
    start_service: bool,
) {
    let found = tokio::time::timeout(
        OPENCODE_DISCOVERY_DEADLINE,
        discover_opencode_system(env, start_service),
    )
    .await
    .unwrap_or_else(|_| {
        Err(anyhow!(
            "OpenCode discovery did not finish within {}s",
            OPENCODE_DISCOVERY_DEADLINE.as_secs()
        ))
    });
    match found {
        Ok(eps) => sessions.extend(eps.into_iter().map(Session::OpenCode)),
        Err(e) if e.downcast_ref::<ServiceNotRunning>().is_some() => {
            notes.push("OpenCode service is not running; its sessions are not listed".into());
        }
        // No OpenCode on this machine: say nothing. An explicit override that is invalid is a
        // real misconfiguration and keeps its note.
        Err(_) if opencode_absent(env) => {}
        Err(e) => notes.push(format!("OpenCode sessions not listed: {e:#}")),
    }
}

/// Whether `target` names an OpenCode session by its form: an `opencode:` address or a `ses_`
/// id (or id prefix).
pub fn looks_like_opencode(target: &str) -> bool {
    target.starts_with("opencode:") || target.starts_with("ses_")
}

/// The sessions an `ask_session` / `send_message` from a Claude or Codex caller resolves
/// `target` among. Claude and Codex come first; OpenCode is discovered only when the target
/// looks like an OpenCode address or id (then the service may be started), or when nothing
/// among `base` matches it (then the service is only probed, never started). A Claude or
/// Codex target therefore never depends on OpenCode.
pub async fn with_opencode_for_target(
    mut base: Vec<Session>,
    env: &(dyn Fn(&str) -> Option<String> + Sync),
    target: &str,
) -> (Vec<Session>, Vec<String>) {
    let mut notes = Vec::new();
    let opencode = looks_like_opencode(target);
    if opencode || matching(&base, target).is_empty() {
        add_opencode(&mut base, &mut notes, env, opencode).await;
    }
    (base, notes)
}

/// `with_opencode_for_target` over the discovered Claude and Codex sessions.
pub async fn sessions_for_target(
    roots: &Roots,
    env: &(dyn Fn(&str) -> Option<String> + Sync),
    target: &str,
) -> (Vec<Session>, Vec<String>) {
    with_opencode_for_target(discover_sessions(roots), env, target).await
}

/// `resolve_session`, with the discovery notes appended to a resolution error (a failed
/// OpenCode discovery otherwise reads as a plain "no match").
pub fn resolve_noted<'a>(
    sessions: &'a [Session],
    target: &str,
    me: Option<&str>,
    notes: &[String],
) -> Result<&'a Session> {
    resolve_session(sessions, target, me).map_err(|e| {
        if notes.is_empty() {
            e
        } else {
            anyhow!("{e:#}; discovery notes: {}", notes.join("; "))
        }
    })
}

/// The pid a target names without a profile: a bare number, or the messaging socket
/// path (`uds:/run/user/<uid>/cc-socks/<pid>.sock`, as `list_sessions` prints it) whose file
/// name is the pid.
fn pid_named_by(target: &str) -> Option<u32> {
    let path = target
        .strip_prefix("uds:")
        .or_else(|| target.strip_prefix("uds="))
        .unwrap_or(target);
    let stem = path.rsplit('/').next()?;
    stem.strip_suffix(".sock").unwrap_or(stem).parse().ok()
}

/// The best-ranked sessions `target` names (empty when none matches).
fn matching<'a>(sessions: &'a [Session], target: &str) -> Vec<&'a Session> {
    let legacy_prefix = target.split_once(':').filter(|(p, _)| {
        sessions
            .iter()
            .any(|s| matches!(s,Session::Claude(e) if profile_matches(&e.profile,p)))
    });
    let bare_pid = pid_named_by(target);
    let mut found = Vec::new();
    for session in sessions {
        let rank = match session {
            Session::Codex(e) => e.match_rank(target),
            Session::OpenCode(e) => e.match_rank(target),
            Session::Agy(e) => e.match_rank(target),
            Session::Claude(e) => {
                let rest = match legacy_prefix {
                    Some((p, r)) if profile_matches(&e.profile, p) => r,
                    Some(_) => continue,
                    None => target,
                };
                if e.session_id == rest
                    || e.name.as_deref() == Some(rest)
                    || (legacy_prefix.is_some() && rest.parse::<u32>().ok() == Some(e.pid))
                {
                    Some(0)
                } else if (rest.chars().count() >= 4 && e.session_id.starts_with(rest))
                    || (legacy_prefix.is_none() && bare_pid == Some(e.pid))
                {
                    Some(1)
                } else {
                    None
                }
            }
        };
        if let Some(rank) = rank {
            found.push((rank, session));
        }
    }
    let tier = found.iter().map(|p| p.0).min();
    found
        .iter()
        .filter(|p| Some(p.0) == tier)
        .map(|p| p.1)
        .collect()
}

pub fn resolve_session<'a>(
    sessions: &'a [Session],
    target: &str,
    me: Option<&str>,
) -> Result<&'a Session> {
    let hits = matching(sessions, target);
    match hits.as_slice() {
        [] => Err(anyhow!(
            "no live session matches {target:?}; live sessions: {}. Address one by name, session id or <profile>:<pid>",
            sessions
                .iter()
                .map(|s| match s.name() {
                    Some(name) => format!("{}={name}", s.key()),
                    None => s.key(),
                })
                .collect::<Vec<_>>()
                .join("; ")
        )),
        [one] if me == Some(one.identity().as_str()) => {
            Err(anyhow!("the target is the calling session itself"))
        }
        [one] => Ok(*one),
        many => Err(anyhow!(
            "{target:?} matches more than one session: {}",
            many.iter().map(|s| s.key()).collect::<Vec<_>>().join("; ")
        )),
    }
}
fn resolve_agy_caller<'a>(
    sessions: &'a [Session],
    agy_pid: Option<u32>,
    env: &dyn Fn(&str) -> Option<String>,
) -> Result<Option<&'a Session>> {
    if let Some(sid) = env("ANTIGRAVITY_CONVERSATION_ID").filter(|s| !s.is_empty()) {
        anyhow::ensure!(is_thread_id(&sid), "invalid agy caller conversation id");
        let data_dir = env("ANTIGRAVITY_APP_DATA_DIR")
            .filter(|s| !s.is_empty())
            .map(PathBuf::from);
        let data_dir_canon = data_dir
            .as_ref()
            .map(|p| std::fs::canonicalize(p).unwrap_or_else(|_| p.clone()));
        let hits: Vec<_> = sessions
            .iter()
            .filter(|s| {
                matches!(s, Session::Agy(e) if e.session_id == sid
                && data_dir.as_ref().is_none_or(|d| {
                    &e.data_dir == d
                        || data_dir_canon.as_ref().is_some_and(|c| {
                            let ec = std::fs::canonicalize(&e.data_dir)
                                .unwrap_or_else(|_| e.data_dir.clone());
                            &ec == c
                        })
                }))
            })
            .collect();
        return match hits.as_slice() {
            [one] => Ok(Some(one)),
            [] => Err(anyhow!("agy caller is not a live conversation")),
            _ => Err(anyhow!(
                "agy caller identity is ambiguous across data directories"
            )),
        };
    }
    if let Some(pid) = agy_pid {
        let hits: Vec<_> = sessions
            .iter()
            .filter(|s| matches!(s, Session::Agy(e) if e.pid == pid))
            .collect();
        return match hits.as_slice() {
            [one] => Ok(Some(one)),
            [] => Ok(None),
            _ => Err(anyhow!(
                "agy caller identity is ambiguous across multiple conversations"
            )),
        };
    }
    Ok(None)
}

/// Explicit request metadata wins. Without it, the nearest host process owns the call: a
/// validated Claude host wins over inherited Codex variables, an intervening Codex host
/// prevents selecting an outer Claude, and an agy host resolves its own conversation (via
/// `ANTIGRAVITY_CONVERSATION_ID` or its unique presence lock) without falling through to an
/// outer Claude or an inherited `CODEX_THREAD_ID`.
pub fn caller_session<'a>(
    sessions: &'a [Session],
    roots: &Roots,
    start_pid: u32,
    meta: &Value,
    env: &dyn Fn(&str) -> Option<String>,
) -> Result<Option<&'a Session>> {
    if meta.get("threadId").is_none() {
        let claude_pid = claude_pid_of(roots, start_pid);
        let mut pid = start_pid;
        let mut seen = std::collections::HashSet::new();
        while pid > 1 && seen.insert(pid) {
            if Some(pid) == claude_pid {
                let hits: Vec<_> = sessions
                    .iter()
                    .filter(|s| matches!(s, Session::Claude(e) if e.pid == pid))
                    .collect();
                return match hits.as_slice() {
                    [one] => Ok(Some(one)),
                    _ => Err(anyhow!(
                        "Claude caller registration is unavailable or ambiguous"
                    )),
                };
            }
            if sessions
                .iter()
                .any(|s| matches!(s, Session::Codex(e) if e.pid == pid))
            {
                break;
            }
            if crate::agy::is_agy_process(roots, pid) {
                return resolve_agy_caller(sessions, Some(pid), env);
            }
            let Some(parent) = crate::endpoints::ppid_of(roots, pid) else {
                break;
            };
            pid = parent;
        }
        if env("ANTIGRAVITY_CONVERSATION_ID").is_some_and(|s| !s.is_empty()) {
            return resolve_agy_caller(sessions, None, env);
        }
    }
    let sid = meta
        .get("threadId")
        .map(|v| v.as_str().unwrap_or(""))
        .map(str::to_owned)
        .or_else(|| env("CODEX_THREAD_ID"));
    if let Some(sid) = sid {
        anyhow::ensure!(is_thread_id(&sid), "invalid Codex caller thread metadata");
        let home = env("CODEX_HOME")
            .filter(|s| !s.is_empty())
            .map(PathBuf::from)
            .or_else(|| env("HOME").map(|h| Path::new(&h).join(".codex")));
        let home = home.map(|p| std::fs::canonicalize(&p).unwrap_or(p));
        let hits: Vec<_> = sessions.iter().filter(|s| matches!(s, Session::Codex(e) if e.session_id == sid && home.as_ref().is_none_or(|h| h == &e.config_dir))).collect();
        return match hits.as_slice() {
            [one] => Ok(Some(one)),
            [] => Err(anyhow!(
                "Codex caller is not a loaded thread in its CODEX_HOME"
            )),
            _ => Err(anyhow!(
                "Codex caller identity is ambiguous across processes/homes"
            )),
        };
    }
    Ok(None)
}
