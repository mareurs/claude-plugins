//! Linux discovery of live Antigravity CLI (`agy`) conversations. Each agy process holds
//! `<data dir>/presence/<conversation id>.lock` open while a conversation is live, so the open
//! file descriptors of `/proc/<pid>` name its conversations; no daemon, hook or agy call is
//! needed. Busy/idle is not inferred from the lock.
use crate::{
    codex::{is_thread_id, proc_env, proc_generation, read_limited},
    endpoints::Roots,
};
use sha2::{Digest, Sha256};
use std::{
    fs,
    path::{Path, PathBuf},
};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AgyEndpoint {
    /// The agy app data dir, the parent of `presence/` (default `~/.gemini/antigravity-cli`).
    pub data_dir: PathBuf,
    pub pid: u32,
    pub session_id: String,
    /// The process's working directory. Always present: a process whose cwd cannot be read is
    /// not listed, because JSON consumers expect a string `cwd` on every session row.
    pub cwd: PathBuf,
    pub generation: Option<String>,
}

impl AgyEndpoint {
    /// Canonical address: the full data dir keeps two agy installs apart.
    pub fn key(&self) -> String {
        format!("agy:{}:{}", self.data_dir.display(), self.session_id)
    }
    /// Filesystem-safe store identity; SHA-256 of the data dir.
    pub fn storage_profile(&self) -> String {
        format!(
            "agy-{:x}-{}",
            Sha256::digest(self.data_dir.as_os_str().as_encoded_bytes()),
            self.session_id
        )
    }
    /// 0 = exact key or id; 1 = id prefix of at least four characters. Like Codex, the
    /// `agy:` prefix may carry the id alone, or the data dir (full path or folder name) and the id.
    pub fn match_rank(&self, target: &str) -> Option<u8> {
        if target == self.key() {
            return Some(0);
        }
        let mut query = target;
        if let Some(rest) = target.strip_prefix("agy:") {
            query = rest;
            if let Some((dir, id)) = rest.rsplit_once(':') {
                if Path::new(dir) != self.data_dir
                    && Some(dir) != self.data_dir.file_name().and_then(|s| s.to_str())
                {
                    return None;
                }
                query = id;
            }
        } else if target.contains(':') {
            return None;
        }
        if query == self.session_id {
            Some(0)
        } else if query.chars().count() >= 4 && self.session_id.starts_with(query) {
            Some(1)
        } else {
            None
        }
    }
}

/// `agy`, or the name a running process keeps after `agy update` renames its binary
/// (`agy.<n>.old`).
fn is_agy(argv0: &[u8]) -> bool {
    let name = argv0.rsplit(|b| *b == b'/').next().unwrap_or_default();
    name == b"agy" || name.starts_with(b"agy.")
}

/// Whether `pid` runs agy (or a renamed agy binary), whatever conversations it holds.
pub fn is_agy_process(roots: &Roots, pid: u32) -> bool {
    read_limited(
        &roots.proc_root.join(pid.to_string()).join("cmdline"),
        65536,
    )
    .is_some_and(|raw| raw.split(|b| *b == 0).next().is_some_and(is_agy))
}

/// `<data dir>/presence/<conversation id>.lock` -> (data dir, conversation id).
fn presence_lock(path: &Path) -> Option<(PathBuf, String)> {
    let sid = path.file_name()?.to_str()?.strip_suffix(".lock")?;
    let presence = path.parent()?;
    if !is_thread_id(sid) || presence.file_name()? != "presence" {
        return None;
    }
    Some((presence.parent()?.to_path_buf(), sid.to_string()))
}

/// The title and the run status of conversation `session_id`, read from agy's own
/// `<data_dir>/conversation_summaries.db` (table `conversation_summaries`). The title is `None`
/// when empty (a new conversation has none yet). The status is `running` or `idle`, from the
/// `status` column only; any other value is `None`. Every failure (no file, not a database, other
/// columns, a lock held longer than 200 ms) gives `(None, None)`: this is agy's internal file, not
/// a documented interface. The file is opened read-only and is never created or changed.
pub fn agy_summary(data_dir: &Path, session_id: &str) -> (Option<String>, Option<String>) {
    let read = || -> rusqlite::Result<(String, String)> {
        let flags =
            rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY | rusqlite::OpenFlags::SQLITE_OPEN_NO_MUTEX;
        let conn = rusqlite::Connection::open_with_flags(
            data_dir.join("conversation_summaries.db"),
            flags,
        )?;
        conn.busy_timeout(std::time::Duration::from_millis(200))?;
        conn.query_row(
            "SELECT title, status FROM conversation_summaries WHERE conversation_id = ?1",
            [session_id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
    };
    let Ok((title, status)) = read() else {
        return (None, None);
    };
    let title = Some(title.trim().to_string()).filter(|t| !t.is_empty());
    let status = match status.as_str() {
        "CASCADE_RUN_STATUS_RUNNING" => Some("running".to_string()),
        "CASCADE_RUN_STATUS_IDLE" => Some("idle".to_string()),
        _ => None,
    };
    (title, status)
}

/// Every conversation that a live agy process holds the presence lock of. A bridge child
/// (`SESSION_BRIDGE_CHILD=1`) is left out.
pub fn discover_agy(roots: &Roots) -> Vec<AgyEndpoint> {
    let Ok(entries) = fs::read_dir(&roots.proc_root) else {
        return vec![];
    };
    let mut out = Vec::new();
    for entry in entries.flatten() {
        let Some(pid) = entry
            .file_name()
            .to_str()
            .and_then(|s| s.parse::<u32>().ok())
        else {
            continue;
        };
        let path = entry.path();
        let Some(raw) = read_limited(&path.join("cmdline"), 65536) else {
            continue;
        };
        if !raw.split(|b| *b == 0).next().is_some_and(is_agy) {
            continue;
        }
        if proc_env(&path)
            .and_then(|env| env.get("SESSION_BRIDGE_CHILD").cloned())
            .is_some_and(|s| s == "1")
        {
            continue;
        }
        let Some(cwd) = fs::read_link(path.join("cwd"))
            .ok()
            .filter(|p| p.is_absolute())
        else {
            continue;
        };
        let Ok(fds) = fs::read_dir(path.join("fd")) else {
            continue;
        };
        for fd in fds.flatten() {
            let Ok(target) = fs::read_link(fd.path()) else {
                continue;
            };
            let Some((data_dir, session_id)) =
                presence_lock(&target).filter(|_| target.is_absolute())
            else {
                continue;
            };
            out.push(AgyEndpoint {
                data_dir,
                pid,
                session_id,
                cwd: cwd.clone(),
                generation: proc_generation(&path),
            });
        }
    }
    out.sort_by(|a, b| {
        (&a.data_dir, &a.session_id, a.pid).cmp(&(&b.data_dir, &b.session_id, b.pid))
    });
    // One row per conversation, the lowest pid: a second fd in one process, or a second
    // process holding the same lock, would give two rows with one key.
    out.dedup_by(|b, a| a.data_dir == b.data_dir && a.session_id == b.session_id);
    out
}
