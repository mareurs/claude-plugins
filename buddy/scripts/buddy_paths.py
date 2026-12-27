"""Resolved profile, project, and global state paths for Buddy.

All global buddy state (specialists, memories, summons log, identity) lives
under a single home shared by every CC instance — default ~/.buddy, overridable
via $BUDDY_HOME. This module is the single source of truth for those paths so
no caller hardcodes a per-profile `~/.claude*/buddy` location.
"""
from __future__ import annotations

import os
from pathlib import Path


def hook_profile_dir() -> Path:
    """Resolve the config directory for a Buddy hook."""
    explicit = os.environ.get("BUDDY_HOOK_PROFILE_DIR")
    if explicit:
        return Path(explicit)

    # Codex loads the plugin from its own cache, including in nested-host sessions.
    codex_home = os.environ.get("CODEX_HOME")
    codex_profile = Path(codex_home) if codex_home else Path.home() / ".codex"
    if Path(__file__).absolute().is_relative_to((codex_profile / "plugins/cache").absolute()):
        return codex_profile

    claude_home = os.environ.get("CLAUDE_CONFIG_DIR")
    return Path(claude_home) if claude_home else Path.home() / ".claude"


def global_root() -> Path:
    env = os.environ.get("BUDDY_HOME")
    if env:
        return Path(env).expanduser()
    return Path.home() / ".buddy"


def global_skills() -> Path:
    return global_root() / "skills"


def global_memory() -> Path:
    return global_root() / "memory"


def summons_log() -> Path:
    return global_root() / "summons.log"


def identity_path() -> Path:
    return global_root() / "identity.json"


def event_project_dir(data: "dict | None") -> "str | None":
    """The project root of the directory Claude Code says this session is working in.

    `workspace.current_dir` when present, else `cwd`, resolved upward with
    `resolve_project_root` — the one rule. The
    statusline (reader) and the skill-ledger hook (writer) each used to pick
    their own key (`workspace.current_dir or cwd` vs bare `cwd`), so for a
    session whose worktree had been removed they addressed two different
    `.buddy/<sid>/` directories. Returns None when neither is set. Never raises.

    See docs/issues/2026-09-11-the-skill-ledger-writes-to-a-deleted-worktree-and-restamps-every-first-seen-as-now.md
    (codescout repo).
    """
    if not isinstance(data, dict):
        return None
    workspace = data.get("workspace")
    current = workspace.get("current_dir") if isinstance(workspace, dict) else None
    directory = current or data.get("cwd")
    return str(resolve_project_root(directory)) if directory else None


def resolve_project_root(cwd: "str | os.PathLike | None") -> Path:
    """Resolve a session cwd upward to the nearest enclosing project root.

    **A cwd is not a project root.** Buddy's per-session directory used to be
    built as `Path(event["cwd"]) / ".buddy" / <sid>`, so a session started in a
    subdirectory planted its state there — observed live as
    `codescout/docs/issues/.buddy/<sid>/` being written at the same time as the
    same session's canonical `codescout/.buddy/<sid>/`. One session, state split
    across two directories, and every consumer that derived a project root back
    out of it resolved against the subdirectory.

    A consequence, silent: a nested `.buddy/` is untracked rather than ignored
    (`.gitignore` is root-anchored `/.buddy/*`), so a peer's `git add -A` commits
    another session's tool log.

    Keeping `event["cwd"]` as the per-session *source* is correct: it belongs to
    the call, and nothing shared between sessions can overwrite it. The defect was one layer up: using it as a root without
    resolving it to one. This is that resolution, in one place, because there are
    at least three cwd-relative planters across two plugins and correcting them
    separately is how they drift.

    Markers, nearest ancestor wins: `.git` (a *file* in a linked worktree, hence
    `exists()` not `is_dir()`) or `.codescout/project.toml`. Falls back to the
    starting directory when neither is found anywhere above — documented, so a
    non-repo cwd behaves exactly as it did before.

    See docs/issues/archive/2026-08-31-buddy-session-dir-treats-cwd-as-project-root.md
    """
    start = Path(cwd) if cwd else Path(os.getcwd())
    try:
        start = start.resolve()
    except OSError:
        return start
    for cand in (start, *start.parents):
        if (cand / ".git").exists():
            return cand
        if (cand / ".codescout" / "project.toml").is_file():
            return cand
    return start


def spill_to_session_dir(
    payload: str,
    name: str,
    project_root: Path,
    sid: str,
) -> str | None:
    """Write a payload to the guard-exempt `.buddy/<sid>/` tree; return its absolute path.

    CC's tool-result persistence path truncates hook stdout over its inline cap to a
    ~2 KB preview with **no `@ref` handle** — measured 2026-09-01 on the compact
    reload block: 44,702 B emitted, 1,789 B delivered (4.0%), the rest written to a
    file nothing in context invites the model to fetch. Mirror codescout's core
    principle — *always buffer, return a compact pointer*: keep stdout tiny, spill the
    body to a path the read guard already exempts (`*/.buddy/*` in pre-tool-guard),
    and let the model pull it in one native `Read`.

    Extracted from `summon_bootstrap.spill_payload`, which hit this wall first as F-4
    on 2026-06-14 and fixed it the same way. The two call sites differ only in
    filename; keeping one implementation is what stops the atomic-write discipline
    below drifting between them.

    The path is absolute because the agent may stand in a subdirectory of the project
    root. None if the write failed — callers fall back to inlining, because a truncated
    body still beats no body.
    """
    try:
        out_dir = project_root / ".buddy" / sid
        out_dir.mkdir(parents=True, exist_ok=True)
        tmp = out_dir / f".{name}.tmp"
        tmp.write_text(payload, encoding="utf-8")
        os.replace(tmp, out_dir / name)
        return str(out_dir / name)
    except OSError:
        return None
