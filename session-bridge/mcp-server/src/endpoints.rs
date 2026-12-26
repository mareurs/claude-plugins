//! Live Claude Code endpoints, read from Claude Code's own registry.
//!
//! An endpoint is one running Claude Code process. A legacy IPC socket or a native
//! Claude command identifies the host, and its live proc entry plus current per-PID
//! registration identifies the session. Its profile comes from
//! the process's `CLAUDE_CONFIG_DIR`; its session id comes ONLY from
//! `<config>/sessions/<pid>.json` (the environ copy is the launch-time id and
//! goes stale after /clear or resume).

use crate::error::{BridgeError, Result};
use crate::paths::{profile_matches, profile_of, short_profile};
use serde::Deserialize;
use std::collections::HashSet;
use std::path::{Path, PathBuf};

/// Clock ticks per second of the times in `/proc/<pid>/stat` (USER_HZ). 100 is the Linux
/// default and a fixed kernel ABI value on the mainstream architectures. `sysconf(_SC_CLK_TCK)`
/// is not called: it reports this same constant, and a fixed value keeps `process_start_ms` a
/// pure function of the files under `Roots`, which the tests fake.
const CLK_TCK: i64 = 100;

/// Where to look. Injectable so tests use a tempdir.
#[derive(Debug, Clone)]
pub struct Roots {
    pub proc_root: PathBuf,
    pub socks: PathBuf,
}

impl Roots {
    /// `/proc` and `/run/user/<uid>/cc-socks`.
    pub fn system() -> Self {
        use std::os::unix::fs::MetadataExt;
        let uid = std::fs::metadata("/proc/self")
            .map(|m| m.uid())
            .unwrap_or(0);
        Roots {
            proc_root: PathBuf::from("/proc"),
            socks: PathBuf::from(format!("/run/user/{uid}/cc-socks")),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Endpoint {
    /// Full profile, e.g. `.claude-example`.
    pub profile: String,
    pub config_dir: PathBuf,
    pub pid: u32,
    pub session_id: String,
    pub name: Option<String>,
    pub kind: Option<String>,
    pub status: Option<String>,
    pub launch_cwd: PathBuf,
    /// Not filled by `discover` (it spawns git); callers use `repo_of(launch_cwd)`.
    pub repo: Option<PathBuf>,
    /// The session's messaging socket (`cc-socks/<pid>.sock`) when it exists: the address
    /// `SendMessage` takes as `uds:<path>`. `None` for a native session without one.
    pub socket: Option<PathBuf>,
}

impl Endpoint {
    /// `<short profile>:<pid>`.
    pub fn key(&self) -> String {
        format!("{}:{}", short_profile(&self.profile), self.pid)
    }

    fn describe(&self) -> String {
        format!(
            "{} kind={} status={} name={}",
            self.key(),
            self.kind.as_deref().unwrap_or("-"),
            self.status.as_deref().unwrap_or("-"),
            self.name.as_deref().unwrap_or("-"),
        )
    }
}

/// The fields of `<config>/sessions/<pid>.json` that we use; the rest is ignored.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Registration {
    pid: Option<u32>,
    session_id: String,
    proc_start: Option<serde_json::Value>,
    cwd: Option<String>,
    kind: Option<String>,
    status: Option<String>,
    name: Option<String>,
}

fn read_environ(roots: &Roots, pid: u32) -> Option<Vec<(String, String)>> {
    let raw = std::fs::read(roots.proc_root.join(pid.to_string()).join("environ")).ok()?;
    Some(
        raw.split(|b| *b == 0)
            .filter_map(|kv| {
                let s = String::from_utf8_lossy(kv);
                s.split_once('=')
                    .map(|(k, v)| (k.to_string(), v.to_string()))
            })
            .collect(),
    )
}

pub(crate) fn env_get<'a>(env: &'a [(String, String)], key: &str) -> Option<&'a str> {
    env.iter().find(|(k, _)| k == key).map(|(_, v)| v.as_str())
}

fn claude_config_dir(env: &[(String, String)]) -> Option<PathBuf> {
    match env_get(env, "CLAUDE_CONFIG_DIR").filter(|s| !s.is_empty()) {
        Some(dir) => Some(PathBuf::from(dir)),
        None => Some(Path::new(env_get(env, "HOME").filter(|s| !s.is_empty())?).join(".claude")),
    }
}

/// Read launch variables only while the target still matches its Linux process registration.
pub(crate) fn target_launch_env(target: &Endpoint) -> Option<Vec<(String, String)>> {
    launch_env_of(&target.config_dir, target.pid, &target.session_id)
}

/// The launch environment of process `pid` when it is still the Claude Code session
/// `session_id` registered under `config_dir`: same start time, same config dir, same session.
/// `None` for any other process, a reused pid, or a missing `/proc` entry.
pub(crate) fn launch_env_of(
    config_dir: &Path,
    pid: u32,
    session_id: &str,
) -> Option<Vec<(String, String)>> {
    let roots = Roots::system();
    let start = process_start_ticks(&roots, pid)?;
    let env = read_environ(&roots, pid)?;
    if claude_config_dir(&env)? != config_dir {
        return None;
    }
    let reg = read_registration(config_dir, pid)?;
    let registered_start: i64 = reg.proc_start?.as_str()?.parse().ok()?;
    if reg.session_id != session_id || registered_start != start {
        return None;
    }
    (process_start_ticks(&roots, pid) == Some(start)).then_some(env)
}

/// The program that the target session runs: `/proc/<pid>/exe`, read only while the process still
/// matches its registration (the same rule as `target_launch_env`). `None` when it does not match,
/// when the link is unreadable, or when the file is gone (the link then ends in ` (deleted)`).
pub(crate) fn target_exe(target: &Endpoint) -> Option<PathBuf> {
    target_launch_env(target)?;
    let exe = std::fs::read_link(
        Roots::system()
            .proc_root
            .join(target.pid.to_string())
            .join("exe"),
    )
    .ok()?;
    (!exe.to_string_lossy().ends_with(" (deleted)")).then_some(exe)
}

/// The one parser of `<config>/sessions/<pid>.json`. `None` when the file is absent,
/// unreadable, malformed, lacks `sessionId`, or names a different pid.
fn read_registration(config_dir: &Path, pid: u32) -> Option<Registration> {
    let json =
        std::fs::read_to_string(config_dir.join("sessions").join(format!("{pid}.json"))).ok()?;
    let reg: Registration = serde_json::from_str(&json).ok()?;
    if reg.pid.is_some_and(|p| p != pid) {
        return None;
    }
    Some(reg)
}

/// The session id Claude Code registered for `pid` in `<config_dir>/sessions/<pid>.json`.
/// `None` when the file is absent, unreadable or malformed, has no `sessionId`, or its
/// `pid` field disagrees with `pid` (a stale or misplaced file).
pub fn registered_session(config_dir: &Path, pid: u32) -> Option<String> {
    read_registration(config_dir, pid).map(|r| r.session_id)
}

/// Whether process `pid` exists: `<proc_root>/<pid>` is a directory. This is the only
/// liveness rule; the socket file is checked separately by `discover`.
pub fn pid_alive(roots: &Roots, pid: u32) -> bool {
    roots.proc_root.join(pid.to_string()).is_dir()
}
/// When process `pid` started, in milliseconds since the epoch: `starttime` (field 22 of
/// `<proc_root>/<pid>/stat`, in clock ticks since boot) plus `btime` (`<proc_root>/stat`,
/// seconds since the epoch). The fields are counted after the LAST `)`, because the comm
/// field (2) may hold spaces and parentheses. `None` when a file is unreadable or a field
/// does not parse.
pub fn process_start_ms(roots: &Roots, pid: u32) -> Option<i64> {
    let ticks = process_start_ticks(roots, pid)?;
    let sys = std::fs::read_to_string(roots.proc_root.join("stat")).ok()?;
    let btime: i64 = sys
        .lines()
        .find_map(|l| l.strip_prefix("btime "))?
        .trim()
        .parse()
        .ok()?;
    btime
        .checked_mul(1000)?
        .checked_add(ticks.checked_mul(1000)? / CLK_TCK)
}

fn process_start_ticks(roots: &Roots, pid: u32) -> Option<i64> {
    let stat = std::fs::read_to_string(roots.proc_root.join(pid.to_string()).join("stat")).ok()?;
    // Count from field 3, after the last ')' in the process name field.
    let rest = stat.get(stat.rfind(')')? + 1..)?;
    rest.split_whitespace().nth(22 - 3)?.parse().ok()
}

fn endpoint_for(roots: &Roots, pid: u32) -> Option<Endpoint> {
    if !pid_alive(roots, pid) {
        return None;
    }
    let env = read_environ(roots, pid)?;
    if env_get(&env, "SESSION_BRIDGE_CHILD") == Some("1") {
        return None;
    }
    let config_dir = claude_config_dir(&env)?;
    let reg = read_registration(&config_dir, pid)?;
    let launch_cwd = std::fs::read_link(roots.proc_root.join(pid.to_string()).join("cwd"))
        .ok()
        .or_else(|| reg.cwd.map(PathBuf::from))?;
    Some(Endpoint {
        profile: profile_of(config_dir.to_str()),
        config_dir,
        pid,
        session_id: reg.session_id,
        name: reg.name,
        kind: reg.kind,
        status: reg.status,
        launch_cwd,
        repo: None,
        socket: Some(roots.socks.join(format!("{pid}.sock"))).filter(|p| p.exists()),
    })
}

/// `claude`, or the versioned binary that it links to (`2.1.358`).
fn is_claude_binary(name: &str) -> bool {
    let parts: Vec<_> = name.split('.').collect();
    name == "claude"
        || (parts.len() == 3
            && parts
                .iter()
                .all(|p| !p.is_empty() && p.bytes().all(|b| b.is_ascii_digit())))
}

/// Official native Claude registers its current session even without the optional IPC socket.
fn native_claude_endpoint(roots: &Roots, pid: u32) -> Option<Endpoint> {
    use std::io::Read;
    let file = std::fs::File::open(roots.proc_root.join(pid.to_string()).join("cmdline")).ok()?;
    let mut bytes = Vec::new();
    file.take(4096).read_to_end(&mut bytes).ok()?;
    let first = std::str::from_utf8(bytes.split(|b| *b == 0).next()?).ok()?;
    if !is_claude_binary(Path::new(first).file_name()?.to_str()?) {
        return None;
    }
    endpoint_for(roots, pid)
}

/// Live endpoints, sorted by profile then pid. Anything unreadable is skipped.
pub fn discover(roots: &Roots) -> Vec<Endpoint> {
    let mut pids = HashSet::new();
    if let Ok(entries) = std::fs::read_dir(&roots.socks) {
        for entry in entries.flatten() {
            if let Some(pid) = entry
                .file_name()
                .to_str()
                .and_then(|s| s.strip_suffix(".sock"))
                .and_then(|s| s.parse::<u32>().ok())
            {
                pids.insert(pid);
            }
        }
    }
    if let Ok(entries) = std::fs::read_dir(&roots.proc_root) {
        for entry in entries.flatten() {
            if let Some(pid) = entry
                .file_name()
                .to_str()
                .and_then(|s| s.parse::<u32>().ok())
            {
                pids.insert(pid);
            }
        }
    }
    let mut out: Vec<_> = pids
        .into_iter()
        .filter_map(|pid| {
            if roots.socks.join(format!("{pid}.sock")).exists() {
                endpoint_for(roots, pid)
            } else {
                native_claude_endpoint(roots, pid)
            }
        })
        .collect();
    out.sort_by(|a, b| (&a.profile, a.pid).cmp(&(&b.profile, b.pid)));
    out
}

pub(crate) fn ppid_of(roots: &Roots, pid: u32) -> Option<u32> {
    let status =
        std::fs::read_to_string(roots.proc_root.join(pid.to_string()).join("status")).ok()?;
    status
        .lines()
        .find_map(|l| l.strip_prefix("PPid:"))?
        .trim()
        .parse()
        .ok()
}

/// Walk PPid to the nearest legacy socket holder or registered native Claude host.
pub fn claude_pid_of(roots: &Roots, start_pid: u32) -> Option<u32> {
    let mut seen = HashSet::new();
    let mut pid = start_pid;
    while pid > 1 && seen.insert(pid) {
        if roots.socks.join(format!("{pid}.sock")).exists()
            || native_claude_endpoint(roots, pid).is_some()
        {
            return Some(pid);
        }
        pid = ppid_of(roots, pid)?;
    }
    None
}

/// The repository's main work tree for `cwd` (shared by its linked worktrees; for a bare repository
/// or a submodule, the common git directory), or `None` when `cwd` is not in a git repository. It
/// reads the files that `git rev-parse --git-common-dir` reads and starts no process: a listing asks
/// for every session, and on a loaded machine a `git` can take seconds.
pub fn repo_of(cwd: &Path) -> Option<PathBuf> {
    let start = cwd.canonicalize().ok()?;
    let common = start.ancestors().find_map(|dir| {
        let dot = dir.join(".git");
        let linked = std::fs::read_to_string(&dot)
            .ok()
            .and_then(|s| Some(dir.join(s.strip_prefix("gitdir:")?.trim())));
        [Some(dot), linked, Some(dir.to_path_buf())]
            .into_iter()
            .flatten()
            .find_map(|d| common_dir(&d))
    })?;
    if common.file_name().is_some_and(|n| n == ".git") {
        common.parent().map(Path::to_path_buf)
    } else {
        Some(common)
    }
}

/// The common git directory of `dir` when `dir` is a git directory: `dir` itself, or what its
/// `commondir` file names (a linked worktree).
fn common_dir(dir: &Path) -> Option<PathBuf> {
    if std::fs::symlink_metadata(dir.join("HEAD")).is_err() {
        return None;
    }
    let common = match std::fs::read_to_string(dir.join("commondir")) {
        Ok(s) => dir.join(s.trim()),
        Err(_) => dir.to_path_buf(),
    };
    if common.join("objects").is_dir() && common.join("refs").is_dir() {
        common.canonicalize().ok()
    } else {
        None
    }
}

/// Resolve `target` (full id, id prefix of at least 4 characters, registry name or
/// `<profile>:<pid>`, each optionally prefixed `<profile>:`) to one endpoint other
/// than `me` (full profile, pid).
pub fn resolve_target<'a>(
    eps: &'a [Endpoint],
    target: &str,
    me: (&str, u32),
) -> Result<&'a Endpoint> {
    let (profile, rest) = match target.split_once(':') {
        Some((p, r)) if eps.iter().any(|e| profile_matches(&e.profile, p)) => (Some(p), r),
        _ => (None, target),
    };
    let pool = || {
        eps.iter()
            .filter(|e| profile.is_none_or(|p| profile_matches(&e.profile, p)))
    };
    let pid_query: Option<u32> = if profile.is_some() {
        rest.parse().ok()
    } else {
        None
    };
    let mut found: Vec<&Endpoint> = pool()
        .filter(|e| {
            e.session_id == rest || e.name.as_deref() == Some(rest) || Some(e.pid) == pid_query
        })
        .collect();
    if found.is_empty() && rest.chars().count() >= 4 {
        found = pool().filter(|e| e.session_id.starts_with(rest)).collect();
    }
    let all = || eps.iter().map(Endpoint::describe).collect::<Vec<_>>();
    if found.is_empty() {
        return Err(BridgeError::TargetNotFound {
            target: target.to_string(),
            candidates: all(),
        });
    }
    // Decide on the FULL match set, caller included: one match is self or the answer,
    // two or more are ambiguous even when the caller is one of them. A tier-1 hit (exact
    // id, name or pid) stops the search before the prefix tier, even when it is the caller.
    match found.as_slice() {
        [one] if one.profile == me.0 && one.pid == me.1 => Err(BridgeError::TargetIsSelf),
        [one] => Ok(one),
        many => Err(BridgeError::AmbiguousTarget {
            target: target.to_string(),
            candidates: many.iter().map(|e| e.describe()).collect(),
        }),
    }
}
