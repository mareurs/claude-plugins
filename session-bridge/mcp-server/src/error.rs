use std::path::{Path, PathBuf};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum BridgeError {
    #[error("claude CLI not found on PATH")]
    ClaudeCliMissing,
    #[error("subprocess timed out after {0}s")]
    Timeout(u64),
    #[error("daily ask bound reached: {spent:.2} USD spent today, bound {bound:.2} USD; a retry fails until the next UTC day. The user raises the bound with the profile file `session-bridge-ask-bound-usd` (a number of USD, or `off`)")]
    BudgetExceeded { spent: f64, bound: f64 },
    #[error("claude binary {0:?} is not an absolute path; resolve it first (SESSION_BRIDGE_CLAUDE_BIN must be absolute)")]
    RelativeBinary(String),
    #[error("no fork was started: its tool guard {0:?} cannot run, and a fork without the guard could act; install session-bridge again and restart this session")]
    NoForkGuard(PathBuf),
    #[error("unreadable fork output: {0}")]
    BadForkOutput(String),
    #[error("the fork reported an error: {0}")]
    ForkFailed(String),
    #[error("no live session matches {target:?}; live sessions: {}", .candidates.join("; "))]
    TargetNotFound {
        target: String,
        candidates: Vec<String>,
    },
    #[error("{target:?} matches more than one session; use a longer id or a <profile>: prefix: {}", .candidates.join("; "))]
    AmbiguousTarget {
        target: String,
        candidates: Vec<String>,
    },
    #[error("the target is the calling session itself")]
    TargetIsSelf,
    #[error("io: {0}")]
    Io(#[from] std::io::Error),
    #[error("serde: {0}")]
    Serde(#[from] serde_json::Error),
    #[error("{message}")]
    OverLimit {
        field: &'static str,
        message: String,
    },
    #[error("notice store: {0}")]
    Store(#[from] rusqlite::Error),
    #[error("not in a git repository")]
    NotInRepo,
    #[error("the folder of the {whose} session is gone: {} was removed or replaced", .folder.display())]
    FolderGone {
        whose: &'static str,
        folder: PathBuf,
    },
    #[error("`to` was given but no target session was resolved; nothing was posted")]
    UnresolvedTarget,
    #[error("state directory not available: set HOME or XDG_STATE_HOME")]
    NoStateDir,
}

impl BridgeError {
    /// `FolderGone` when `cwd` is no folder, else `None`. `cwd` is usually the link
    /// `/proc/<pid>/cwd`: it ends in ` (deleted)` once the folder is removed, also when a new folder
    /// takes the same path. The message names the path without that suffix.
    pub fn folder_gone(whose: &'static str, cwd: &Path) -> Option<Self> {
        if cwd.is_dir() {
            return None;
        }
        let folder = match cwd.to_str().and_then(|p| p.strip_suffix(" (deleted)")) {
            Some(p) => PathBuf::from(p),
            None => cwd.to_path_buf(),
        };
        Some(Self::FolderGone { whose, folder })
    }
}

pub type Result<T> = std::result::Result<T, BridgeError>;
