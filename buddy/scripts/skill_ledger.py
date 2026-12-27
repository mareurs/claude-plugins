"""Session ledger of loaded skills — the certain record behind the statusline and the compact reload.

Two load classes, two sources of truth:

- **Buddy summons** are recorded hook-side by ``summon_bootstrap`` into
  ``state.json:active_specialists`` (zero lag, deterministic). They do NOT
  appear in this ledger — the statusline already renders them.
- **Skill-tool loads** (``Skill('plugin:skill')``) do fire PostToolUse on Claude Code
  2.1.296 and 2.1.332 (measured 2026-10-13 and 2026-11-25; anthropics/claude-code#43630
  reported that they did not). This ledger does not use that hook: a typed
  ``/plugin:skill`` is not a tool call, so the transcript JSONL the harness writes is the one
  ground truth for both. ``scan_transcript`` tail-reads it from a saved
  byte offset on each UserPromptSubmit and records:
    * assistant ``tool_use`` entries with ``name == "Skill"`` → ``input.skill``
    * ``<command-name>plugin:skill</command-name>`` user invocations
      (plugin-namespaced only)
  In Codex the rollout holds a mentioned skill as a user message; a skill the agent opens by itself
  is a tool call that names its ``SKILL.md`` in the plugin cache. OpenCode names no transcript: there
  the events are read (``record_skill`` for the tool, ``scan_from_event`` for a skill the user attached).
  ``buddy:*`` is excluded on all paths — buddy commands are not skills and
  persona loads are tracked in state.json by the summon bootstrap. Compact
  summaries / meta lines are skipped (they replay earlier content).

Ledger file: ``.buddy/<sid>/loaded_skills.json``::

    {"version": 1, "transcript_offset": N,
     "skills": {"<id>": {}}}

Only the ids are read, in the order of their first load. The scan prints nothing.

Lag note: a Skill-tool load becomes visible at the *next* prompt submit.
Silent on all failures — the ledger is advisory, never breaks a turn.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from scripts.buddy_paths import event_project_dir

LEDGER_FILENAME = "loaded_skills.json"

_COMMAND_RE = re.compile(r"<command-name>/?([a-z0-9-]+:[a-z0-9_:-]+)</command-name>")


def ledger_path(project_root: Path, session_id: str) -> Path:
    return project_root / ".buddy" / session_id / LEDGER_FILENAME


def load_ledger(path: Path) -> dict:
    """The ledger at *path*; an absent or unreadable one reads as empty."""
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, json.JSONDecodeError, ValueError):
        data = None
    if isinstance(data, dict) and isinstance(data.get("skills"), dict):
        data.setdefault("version", 1)
        data.setdefault("transcript_offset", 0)
        return data
    return {"version": 1, "transcript_offset": 0, "skills": {}}


def save_ledger(path: Path, ledger: dict) -> None:
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(ledger, indent=1), encoding="utf-8")
        tmp.replace(path)
    except OSError:
        pass


_CODEX_SKILL_KIND = "skills.selected_skill_instructions"
_CODEX_SKILL_HEADER = re.compile(r"<skill>\n<name>([^<>\r\n]+)</name>\n<path>[^\r\n]+</path>\n")


_CODEX_CALLS = ("custom_tool_call", "function_call", "local_shell_call")
# The version directory of the cache tells a skill that is opened from one that is worked on in its repository.
_CODEX_SKILL_FILE = re.compile(r"/plugins/cache/[^/\s\"']+/([\w.-]+)/[^/\s\"']+/skills/([\w-]+)/SKILL\.md")
# OpenCode puts a skill that the user attaches in front of the prompt, in this element.
_OPENCODE_SKILL = re.compile(r'<skill_content name="([^"<>\n]+)">')


def _codex_skill_ids(message: object) -> list[str]:
    if isinstance(message, dict) and message.get("type") in _CODEX_CALLS:
        found = _CODEX_SKILL_FILE.findall(json.dumps(message, ensure_ascii=False))
        return [f"{plugin}:{skill}" for plugin, skill in found if plugin != "buddy"]
    if not isinstance(message, dict) or message.get("type") != "message" or message.get("role") != "user":
        return []
    metadata = message.get("internal_chat_message_metadata_passthrough")
    if not isinstance(metadata, dict):
        return []
    content = message.get("content")
    kinds = metadata.get("content_item_kinds")
    item_metadata = metadata.get("content_item_metadata")
    if not all(isinstance(items, list) for items in (content, kinds, item_metadata)):
        return []
    if not len(content) == len(kinds) == len(item_metadata):
        return []

    skills = []
    for item, kind, info in zip(content, kinds, item_metadata):
        if kind != _CODEX_SKILL_KIND or not isinstance(info, dict):
            continue
        provenance = info.get("provenance")
        if not isinstance(provenance, dict) or provenance.get("type") != "skills":
            continue
        if not isinstance(item, dict) or item.get("type") != "input_text":
            continue
        text = item.get("text")
        if not isinstance(text, str) or not text.endswith("\n</skill>"):
            continue
        header = _CODEX_SKILL_HEADER.match(text)
        if header:
            skill = header.group(1).strip()
            if skill and not skill.startswith("buddy:"):
                skills.append(skill)
    return skills

def _skill_ids_in_line(line: str) -> list[str]:
    """Extract skill identifiers from one transcript JSONL line.

    Only genuine conversation lines count: compact summaries and meta lines
    replay earlier content verbatim, so they are no loads of their own.
    buddy:* is excluded on every path — buddy commands are not skills, and
    persona loads are tracked in state.json by the summon bootstrap.
    """
    out: list[str] = []
    if (
        '"Skill"' not in line
        and "<command-name>" not in line
        and _CODEX_SKILL_KIND not in line
        and not _CODEX_SKILL_FILE.search(line)
    ):
        return out
    try:
        obj = json.loads(line)
    except (json.JSONDecodeError, ValueError):
        return out
    if not isinstance(obj, dict):
        return out
    if obj.get("type") == "response_item":
        return _codex_skill_ids(obj.get("payload"))
    if obj.get("type") not in ("user", "assistant"):
        return out
    if obj.get("isCompactSummary") or obj.get("isMeta"):
        return out
    message = obj.get("message")
    if not isinstance(message, dict):
        return out
    content = message.get("content")
    if isinstance(content, list):
        for item in content:
            if not isinstance(item, dict):
                continue
            if item.get("type") == "tool_use" and item.get("name") == "Skill":
                skill = (item.get("input") or {}).get("skill")
                if isinstance(skill, str) and skill:
                    skill = skill.lstrip("/")
                    if not skill.startswith("buddy:"):
                        out.append(skill)
            elif item.get("type") == "text":
                out.extend(_command_skills(item.get("text") or ""))
    elif isinstance(content, str):
        out.extend(_command_skills(content))
    return out


def _command_skills(text: str) -> list[str]:
    """Plugin-namespaced <command-name> invocations, excluding buddy:* commands."""
    return [
        m for m in _COMMAND_RE.findall(text)
        if not m.startswith("buddy:")
    ]


def scan_transcript(transcript_path: Path, ledger_file: Path) -> None:
    """Scan the transcript bytes past the saved offset and add the skills they load to the ledger."""
    try:
        size = transcript_path.stat().st_size
    except OSError:
        return

    ledger = load_ledger(ledger_file)
    offset = int(ledger.get("transcript_offset", 0) or 0)
    if offset > size:
        offset = 0  # transcript rotated/rewritten (e.g. compact) — rescan

    try:
        with open(transcript_path, encoding="utf-8", errors="replace") as f:
            f.seek(offset)
            chunk = f.read()
            new_offset = f.tell()
    except OSError:
        return

    for line in chunk.splitlines():
        for skill in _skill_ids_in_line(line):
            ledger["skills"].setdefault(skill, {})

    ledger["transcript_offset"] = new_offset
    if new_offset != offset:
        save_ledger(ledger_file, ledger)


def record_skill(event: dict) -> None:
    """Record a Skill call from the tool event itself, for a harness whose events name no transcript (OpenCode)."""
    given = event.get("tool_input") or {}
    skill = given.get("skill")
    if isinstance(skill, str):
        _record_from_event(event, [skill])


def _record_from_event(event: dict, skills: list[str]) -> None:
    root, sid = event_project_dir(event), event.get("session_id")
    skills = [s.lstrip("/") for s in skills]
    skills = [s for s in skills if s and not s.startswith("buddy:")]
    if event.get("transcript_path") or not (skills and root and sid) or not Path(root).is_dir():
        return
    path = ledger_path(Path(root), sid)
    ledger = load_ledger(path)
    for skill in skills:
        ledger["skills"].setdefault(skill, {})
    save_ledger(path, ledger)


def loaded_skills(project_root: Path, session_id: str) -> list[str]:
    """Skill ids recorded for this session, insertion-ordered (for statusline)."""
    ledger = load_ledger(ledger_path(project_root, session_id))
    return list(ledger.get("skills", {}).keys())


def scan_from_event(event: dict) -> None:
    """Hook entry point: scan using the fields of a UserPromptSubmit or SessionStart event.

    The ledger root is `event_project_dir(event)` — the same rule the statusline
    reader uses. A root that no longer exists (a removed worktree whose session
    is still alive) is refused: `.buddy/<sid>/` is only ever created beneath a
    directory that is already there, so removing a worktree stays removed.
    """
    try:
        transcript = event.get("transcript_path")
        root = event_project_dir(event)
        sid = event.get("session_id")
        if transcript and root and sid and Path(root).is_dir():
            scan_transcript(Path(transcript), ledger_path(Path(root), sid))
        elif not transcript:
            _record_from_event(event, _OPENCODE_SKILL.findall(str(event.get("prompt") or "")))
    except Exception:
        pass
