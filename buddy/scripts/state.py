"""State file helpers for the buddy plugin.

All failures are silent — missing or corrupt state is replaced with defaults.
The buddy must never break user flow.
"""
import json
import os
import re
import shutil
import stat
import subprocess
import tempfile
import time
from contextlib import ExitStack, contextmanager
from functools import wraps
from pathlib import Path

STATE_VERSION = 1

# Only the UUID directories used by Claude Code and Codex are in scope.
_SESSION_DIR_NAME = re.compile(r"[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}", re.ASCII | re.IGNORECASE)
_SESSION_RETENTION_SECONDS = 30 * 24 * 60 * 60

# Whether this platform can report a process's start time for PID-reuse
# detection. POSIX has `ps -o lstart=`. On Windows the by-ppid index keys
# on PPID alone, and session directory GC checks whether the PID has exited.
_START_TIME_SUPPORTED = os.name != "nt"


def default_state() -> dict:
    return {
        "version": STATE_VERSION,
        "current_session_id": "",
        "signals": {
            "context_pct": 0,
            "last_edit_ts": 0,
            "last_commit_ts": 0,
            "session_start_ts": 0,
            "prompt_count": 0,
            "tool_call_count": 0,
            "last_test_result": None,
            "recent_errors": [],
            "idle_ts": 0,
        },
        "active_specialists": [],
        "parent_sid": "",
    }


def load_state(path: Path) -> dict:
    """Load state.json from `path`. Returns default_state() on any failure."""
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return default_state()

    if not isinstance(data, dict) or data.get("version") != STATE_VERSION:
        return default_state()

    default = default_state()
    for key, value in default.items():
        if key not in data:
            data[key] = value
    for key, value in default["signals"].items():
        if key not in data.get("signals", {}):
            data["signals"][key] = value
    return data


def save_state(path: Path, state: dict) -> None:
    """Write state to `path` atomically (temp file + rename).

    Silent on failure — callers must not depend on state persisting.
    """
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp_path = tempfile.mkstemp(
            prefix=".state-", suffix=".json.tmp", dir=path.parent
        )
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(state, f, indent=2)
            os.replace(tmp_path, path)
        except Exception:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass
            raise
    except Exception:
        # Silent — never break the user's flow.
        pass


@contextmanager
def session_lock(path: Path):
    """Hold the lock of a session's state.json from load_state to save_state.

    Hooks of one session overlap (parallel tool calls, tool hooks in the background), and an update made between
    another hook's load and save was lost: 9 of 96 calls (OpenCode 2.6.7, 2026-12-27). Not reentrant. Where no lock
    can be taken the update goes on without one.
    """
    from scripts import migrate_global

    with ExitStack() as held:
        try:
            held.enter_context(migrate_global._advisory_lock(path.with_name(".state.lock"), wait=True))
        except OSError:
            pass
        yield


def updates_session_state(handler):
    """Run a hook handler `(event, path)` under the lock of the state file it updates."""
    @wraps(handler)
    def locked(event: dict, path: Path) -> None:
        with session_lock(path):
            handler(event, path)
    return locked


ACTIVE_PLAN_FILENAME = "active_plan.json"


def load_active_plan(session_dir: Path) -> dict | None:
    """Return the active_plan.json dict, or None if missing/invalid.

    On parse failure, silently unlinks the corrupted file so a fresh
    detection can overwrite it. Never raises.
    """
    plan_path = session_dir / ACTIVE_PLAN_FILENAME
    if not plan_path.exists():
        return None
    try:
        with open(plan_path, "r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, OSError):
        try:
            plan_path.unlink()
        except OSError:
            pass
        return None


def save_active_plan(
    session_dir: Path,
    path: str,
    source: str,
    now: int,
) -> None:
    """Write active_plan.json atomically.

    Explicit-over-auto precedence: if an existing entry has source='explicit',
    auto writes are refused. Caller MUST pass a project-relative path.
    """
    if source not in ("auto", "explicit"):
        return

    existing = load_active_plan(session_dir)
    set_at = now
    if existing:
        if existing.get("source") == "explicit" and source == "auto":
            return  # explicit sticks
        # Preserve original set_at when re-saving the same logical entry
        if existing.get("path") == path:
            set_at = existing.get("set_at", now)

    data = {
        "path": path,
        "source": source,
        "set_at": set_at,
        "touched_ts": now,
    }

    plan_path = session_dir / ACTIVE_PLAN_FILENAME
    try:
        plan_path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp_path = tempfile.mkstemp(
            prefix=".active-plan-", suffix=".json.tmp", dir=plan_path.parent
        )
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
            os.replace(tmp_path, plan_path)
        except Exception:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass
            raise
    except Exception:
        pass


def session_state_path(project_root: Path, session_id: str) -> Path:
    """Per-session state.json path. Hooks/statusline write here; slash commands
    look it up via resolve_session_id_for_command()."""
    return project_root / ".buddy" / session_id / "state.json"


def pid_started_at(pid: int) -> str | None:
    """Return process start time as an opaque string, or None if unavailable.

    POSIX: uses `ps -o lstart= -p <pid>` (Linux + macOS). Returns None if the
    pid is gone or ps fails. Windows has no `ps` and no stdlib process-start
    API, so start-time reuse detection is unsupported there
    (``_START_TIME_SUPPORTED`` is False) — this returns None immediately and
    the resolver keys on PPID alone. Used to detect PID reuse: if a stored
    start_time differs from the current value for the same pid, the entry is
    stale.
    """
    if not _START_TIME_SUPPORTED:
        return None
    try:
        result = subprocess.run(
            ["ps", "-o", "lstart=", "-p", str(pid)],
            capture_output=True, text=True, timeout=2,
        )
        if result.returncode != 0:
            return None
        out = result.stdout.strip()
        return out or None
    except (subprocess.SubprocessError, OSError, ValueError):
        return None


# OpenCode (2.1.3, measured in its binary) sets OPENCODE_SESSION_ID in the environment of every
# shell command the model runs, to the id of the session that runs it. One `opencode serve`
# hosts every session, so there the by-ppid entry (the service pid) and the
# .current_session_id pointer name whichever session prompted last, and a /buddy-* command
# changed another session's state. Claude Code and Codex do not set it.
SESSION_ID_ENV = "OPENCODE_SESSION_ID"


def session_id_from_env(
    project_root: Path, env_name: str = SESSION_ID_ENV
) -> str | None:
    """A host session ID when it names an existing .buddy/<sid>/ dir, else None.

    The dir check lets a subagent's shell fall through: it carries the child's id, and
    buddy keeps state per main session only.
    """
    sid = os.environ.get(env_name, "").strip()
    if not sid or sid in (".", "..") or "/" in sid or "\\" in sid:
        return None
    try:
        return sid if (Path(project_root) / ".buddy" / sid).is_dir() else None
    except OSError:
        return None


def _parent_pid(pid: int) -> int | None:
    """Parent of ``pid``, or None when it is gone or unknown.

    Uses the same ``ps`` as ``pid_started_at`` (Linux + macOS); on Windows it returns None, so
    the resolver there keeps looking at the one pid it was given.
    """
    if not _START_TIME_SUPPORTED:
        return None
    try:
        result = subprocess.run(
            ["ps", "-o", "ppid=", "-p", str(pid)],
            capture_output=True, text=True, timeout=2,
        )
        out = result.stdout.strip()
        if result.returncode != 0 or not out.isdigit():
            return None
        return int(out)
    except (subprocess.SubprocessError, OSError, ValueError):
        return None


# A command's shell sits below the host process: python -> MCP server -> host is two hops. The
# walk stops at this depth, so a corrupt or cyclic chain cannot spin.
_MAX_ANCESTORS = 16


def _sid_from_by_ppid(buddy_dir: Path, pid: int) -> str | None:
    """The session ``by-ppid/<pid>`` names, when the entry is verified, else None."""
    ppid_dir = buddy_dir / "by-ppid" / str(pid)
    sid_file = ppid_dir / "session_id"
    started_file = ppid_dir / "started_at"
    if not sid_file.is_file():
        return None
    try:
        if not _START_TIME_SUPPORTED:
            # Platform can't verify process start time (e.g. Windows: no
            # stdlib start-time API) — trust the PPID mapping alone. NOTE:
            # session-start GC cannot detect PID reuse without a start-time
            # either, so a reused PID could resolve to a dead session. This
            # is an accepted, bounded Windows-only limitation; the by-ppid
            # *writer* is still bash-only (ported in P3), so this branch is
            # not yet reached on Windows. Revisit the Windows by-ppid
            # strategy when the writer lands.
            return sid_file.read_text().strip() or None
        if started_file.is_file():
            stored_started = started_file.read_text().strip()
            current_started = pid_started_at(pid)
            if current_started and current_started == stored_started:
                return sid_file.read_text().strip() or None
    except OSError:
        pass
    return None


def resolve_session_id_for_command(project_root: Path, ppid: int) -> str | None:
    """Resolve the active session_id for a slash command running under PPID.

    Resolution chain:
      0. $OPENCODE_SESSION_ID, when .buddy/<it>/ exists (session_id_from_env)
      1. by-ppid/<pid>/{session_id,started_at} for PPID, then for each ancestor of PPID
         (nearest first) — verify started_at matches current (on platforms without
         start-time support, trust the PPID mapping alone). The host writes that entry
         at every SessionStart, so it names the session that runs the command even when
         several sessions share the project and when the shell is two levels below the host.
      2. Codex thread ID, or root session ID when only the root has Buddy state
      3. .current_session_id pointer (last-writer)
      4. Sole session dir under .buddy/ (excluding by-ppid)
      5. None
    """
    buddy_dir = project_root / ".buddy"
    if not buddy_dir.is_dir():
        return None

    # 0. The session the host says runs this command
    sid = session_id_from_env(project_root)
    if sid:
        return sid

    # 1. by-ppid index with PID-reuse verification, for PPID and its ancestors
    pid: int | None = ppid
    seen: set[int] = set()
    for _ in range(_MAX_ANCESTORS):
        if pid is None or pid <= 1 or pid in seen:
            break
        seen.add(pid)
        sid = _sid_from_by_ppid(buddy_dir, pid)
        if sid:
            return sid
        pid = _parent_pid(pid)

    # Native Codex tool shells can run outside the registered PID ancestry.
    for env_name in ("CODEX_THREAD_ID", "CODEX_SESSION_ID"):
        sid = session_id_from_env(project_root, env_name)
        if sid:
            return sid

    # 3. Last-writer pointer
    pointer = buddy_dir / ".current_session_id"
    if pointer.is_file():
        try:
            sid = pointer.read_text().strip()
            if sid:
                return sid
        except OSError:
            pass

    # 4. Lone session dir (skip by-ppid and dotfiles)
    try:
        candidates = [
            p for p in buddy_dir.iterdir()
            if p.is_dir() and p.name != "by-ppid" and not p.name.startswith(".")
        ]
        if len(candidates) == 1:
            return candidates[0].name
    except OSError:
        pass

    return None
def update_ppid_index(project_root, sid: str, ppid: int) -> None:
    """Write the last-writer pointer + by-ppid/<ppid> mapping for this session.

    Cross-platform replacement for the bash `echo … > … ; ps -o lstart= …`
    block in the session-start / user-prompt-submit wrappers. started_at is
    written only where process start-time is available (POSIX); on Windows it
    is omitted and the resolver keys on PPID alone (see pid_started_at). All
    writes are best-effort — buddy must never break the user's flow.
    """
    buddy_dir = Path(project_root) / ".buddy"
    ppid_dir = buddy_dir / "by-ppid" / str(ppid)
    try:
        ppid_dir.mkdir(parents=True, exist_ok=True)
    except OSError:
        pass
    for path, value in (
        (buddy_dir / ".current_session_id", sid),
        (ppid_dir / "session_id", sid),
    ):
        try:
            path.write_text(value)
        except OSError:
            pass
    started = pid_started_at(ppid)
    if started:
        try:
            (ppid_dir / "started_at").write_text(started)
        except OSError:
            pass


def gc_ppid_index(project_root, keep_ppid: int) -> None:
    """Prune stale by-ppid entries (dead pid, or PID reused → start-time drift).

    Only runs where start-time verification is supported; on platforms without
    it (Windows), reuse cannot be detected safely, so entries are left in place
    (session-end removes each session's own entry, and the resolver trusts the
    PPID mapping there — an accepted, bounded limitation).
    """
    if not _START_TIME_SUPPORTED:
        return
    by_ppid = Path(project_root) / ".buddy" / "by-ppid"
    if not by_ppid.is_dir():
        return
    try:
        entries = list(by_ppid.iterdir())
    except OSError:
        return
    for entry in entries:
        if not entry.is_dir():
            continue
        try:
            pid = int(entry.name)
        except ValueError:
            continue
        if pid == keep_ppid:
            continue
        stored = ""
        started_file = entry / "started_at"
        if started_file.is_file():
            try:
                stored = started_file.read_text().strip()
            except OSError:
                stored = ""
        current = pid_started_at(pid) or ""
        if not current or current != stored:
            shutil.rmtree(entry, ignore_errors=True)


def _windows_pid_exists(pid: int) -> bool:
    """Keep the mapping unless Windows can confirm the process has exited."""
    try:
        import _winapi
    except ImportError:
        return True

    try:
        handle = _winapi.OpenProcess(_winapi.SYNCHRONIZE, False, pid)
    except OSError as exc:
        # ERROR_INVALID_PARAMETER means there is no process for this PID.
        return getattr(exc, "winerror", None) != 87
    try:
        return _winapi.WaitForSingleObject(handle, 0) != _winapi.WAIT_OBJECT_0
    finally:
        _winapi.CloseHandle(handle)


def _session_dir_expired(path: Path, cutoff: float) -> bool:
    """Only prune old, flat session state. Appends can leave the dir mtime unchanged."""
    try:
        metadata = path.lstat()
        if not stat.S_ISDIR(metadata.st_mode) or path.is_junction() or metadata.st_mtime >= cutoff:
            return False
        for child in path.iterdir():
            metadata = child.lstat()
            if not stat.S_ISREG(metadata.st_mode) or metadata.st_mtime >= cutoff:
                return False
    except OSError:
        return False
    return True


def prune_session_dirs(project_root: Path, keep_sid: str) -> None:
    """Expire inactive UUID session dirs after 30 days in a Git working tree.

    Run after gc_ppid_index and the SessionStart state reads. The surviving POSIX
    mappings protect live sessions even if they have been idle past the cutoff.
    """
    buddy_dir = project_root / ".buddy"
    cutoff = time.time() - _SESSION_RETENTION_SECONDS
    try:
        if buddy_dir.is_symlink() or buddy_dir.is_junction():
            return
        expired = {
            path.name: path for path in buddy_dir.iterdir()
            if path.name != keep_sid
            and _SESSION_DIR_NAME.fullmatch(path.name)
            and _session_dir_expired(path, cutoff)
        }
        if not expired:
            return

        # Git can track state even when .buddy is ignored. Check the index once,
        # and skip cleanup if it cannot be read.
        tracked = subprocess.run(
            ["git", "ls-files", "--cached", "-z", "--", ".buddy/"],
            cwd=project_root, capture_output=True, check=True, timeout=2,
        ).stdout
        tracked_dirs = {
            os.fsdecode(path.split(b"/", 2)[1]).lower()
            for path in tracked.split(b"\0") if path.startswith(b".buddy/")
        }
        for sid in tuple(expired):
            if sid.lower() in tracked_dirs:
                expired.pop(sid)
        if not expired:
            return

        by_ppid = buddy_dir / "by-ppid"
        for entry in by_ppid.iterdir():
            if not entry.name.isascii() or not entry.name.isdecimal():
                continue
            try:
                sid = (entry / "session_id").read_text().strip()
            except FileNotFoundError:
                continue
            if sid in expired and (_START_TIME_SUPPORTED or _windows_pid_exists(int(entry.name))):
                expired.pop(sid)

        for path in expired.values():
            if _session_dir_expired(path, cutoff):
                shutil.rmtree(path, ignore_errors=True)
    except (OSError, subprocess.SubprocessError, UnicodeError):
        return


def remove_ppid_entry(project_root, ppid: int) -> None:
    """Remove this session's own by-ppid entry (SessionEnd cleanup)."""
    entry = Path(project_root) / ".buddy" / "by-ppid" / str(ppid)
    if entry.is_dir():
        shutil.rmtree(entry, ignore_errors=True)
