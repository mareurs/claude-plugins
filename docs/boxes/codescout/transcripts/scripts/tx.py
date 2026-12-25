"""The transcript reader that the other scripts import. The transcripts-miner skill owns this file: fix it there.

    import tx
    for call in tx.tool_calls(since=tx.parse_since("7d"), project=tx.repository()):
        print(call.name, call.failure)

It reads Claude Code transcripts (`<profile>/projects/**/*.jsonl`) and writes nothing. Sessions are copied
between profiles and forks repeat earlier turns, so a record counts once by `uuid`, usage once by message id,
and a tool call once by its id. A turn that a fork repeats belongs to the session it came from.
Run as a script, it prints its version, the profiles and the number of transcript files.
"""
import argparse
import json
import os
import re
import subprocess
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path

READER_VERSION = 2
WIDEN = "Read more with --since 30d or --all-projects."  # what a script adds when it found nothing


@dataclass
class Message:
    """One answer of the model. `usage` is the API's: input_tokens, cache_creation_input_tokens, ..."""
    id: str
    session: str
    agent: str | None
    project: str
    model: str
    time: datetime
    usage: dict


@dataclass
class Call:
    """One tool call. `result` is None when no result was found, for example in a session that still runs.

    `failure`: "tool_error" (the harness marked it), "refused" (the tool said no in its answer), "timeout" (a
    command ran out of time), "exit" (a command ended with a code other than 0, which is often a normal
    answer), or None.
    """
    id: str
    name: str
    input: dict
    session: str
    agent: str | None
    project: str
    time: datetime
    result: str | None
    failure: str | None


@dataclass
class Prompt:
    """One user message that holds no tool result, or one that was queued while the agent worked. `human` is
    False for hooks, notifications, briefs and the commands of the interface (`/compact`, `/model`)."""
    session: str
    agent: str | None
    project: str
    time: datetime
    text: str
    human: bool


def profiles():
    """The profile folders that hold transcripts. TX_PROFILES (a path list) replaces the search."""
    fixed = os.environ.get("TX_PROFILES")
    if fixed:
        found = [Path(p).expanduser() for p in fixed.split(os.pathsep) if p]
    else:
        config = os.environ.get("CLAUDE_CONFIG_DIR")
        home = Path.home()
        found = [Path(config).expanduser()] if config else []
        found += [home / ".claude", *sorted(home.glob(".claude-*"))]
    return list(dict.fromkeys(p.resolve() for p in found if (p / "projects").is_dir()))


def files(since=None):
    """The transcript files written since `since`: main conversations before subagents, then the oldest first.

    A fork subagent repeats the call that started it, so the main conversation must be read first."""
    dated = []
    for profile in profiles():
        for path in (profile / "projects").rglob("*.jsonl"):
            try:
                dated.append((_agent(path) is not None, path.stat().st_mtime, str(path), path))
            except OSError:  # deleted since the listing
                continue
    return [path for _, mtime, _, path in sorted(dated) if since is None or mtime >= since.timestamp()]


def parse_since(text):
    """`7d`, `24h` or an ISO date or time (UTC when it names no zone)."""
    back = re.fullmatch(r"(\d+)([dh])", text)
    if back:
        try:
            return datetime.now(timezone.utc) - timedelta(**{{"d": "days", "h": "hours"}[back[2]]: int(back[1])})
        except OverflowError:
            raise ValueError(f"{text!r} is too far back") from None
    if not re.match(r"\d{4}-\d{2}-\d{2}", text):
        raise ValueError(f"{text!r} is not a time: use 7d, 24h or 2026-12-01")
    when = _iso(text)
    return when if when.tzinfo else when.replace(tzinfo=timezone.utc)


def _iso(text):
    return datetime.fromisoformat(re.sub(r"Z$", "+00:00", text))  # Python 3.10 refuses the Z


def _time(record):
    try:
        return _iso(record["timestamp"])
    except (KeyError, TypeError, ValueError):
        return None


def _session(record):
    """The session a record belongs to: a turn that a fork copied names the one it came from."""
    origin = record.get("forkedFrom")
    return str((origin.get("sessionId") if isinstance(origin, dict) else None) or record.get("sessionId") or "")


def _inside(folder, project):
    """`project` is a folder, a list of folders, or None for every project."""
    if not project:
        return True
    roots = [os.path.abspath(os.path.expanduser(p)) for p in ([project] if isinstance(project, (str, Path)) else project)]
    return any(folder == root or folder.startswith(root.rstrip("/") + "/") for root in roots)


def _read(since=None, project=None, session=None, markers=('"uuid"',)):
    """Yield (path, record) once per uuid, from the lines that hold one of `markers`."""
    seen = set()
    for path in files(since):
        try:
            handle = open(path, encoding="utf-8", errors="replace")
        except OSError:
            continue
        with handle:
            for line in handle:
                if not any(marker in line for marker in markers):
                    continue
                try:
                    record = json.loads(line)
                except ValueError:  # the last line of a session that is being written
                    continue
                if "\\ud" in line or "\\uD" in line:  # half an emoji is no text that can be printed
                    record = json.loads(json.dumps(record, ensure_ascii=False).encode("utf-8", "replace"))
                if not isinstance(record, dict) or not record.get("uuid") or record["uuid"] in seen:
                    continue
                if session and not _session(record).startswith(session):
                    continue
                if not _inside(record.get("cwd") or "", project):
                    continue
                if since:
                    when = _time(record)
                    if when is None or when < since:
                        continue
                seen.add(record["uuid"])
                yield path, record


def records(since=None, project=None, session=None):
    """Raw records (dicts), each once. Use it when messages, tool_calls and prompts do not hold what you need."""
    for _, record in _read(since, project, session):
        yield record


def _agent(path):
    return path.stem if "subagents" in path.parts else None


def _content(record):
    message = record.get("message")
    return message.get("content") if isinstance(message, dict) else None


def _blocks(record, kind):
    content = _content(record)
    if isinstance(content, list):
        yield from (b for b in content if isinstance(b, dict) and b.get("type") == kind)


def _text(content):
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "\n".join(b.get("text") or "" for b in content if isinstance(b, dict) and b.get("type") == "text")
    return ""


def _where(path, record):
    return {"session": _session(record) or path.stem, "agent": _agent(path),
            "project": record.get("cwd") or "", "time": _time(record)}


def messages(since=None, project=None, session=None):
    """Messages of the model, once each: a transcript repeats the whole usage on every line of a message."""
    seen = set()
    for path, record in _read(since, project, session, ('"assistant"',)):
        message = record.get("message")
        if record.get("type") != "assistant" or not isinstance(message, dict):
            continue
        mid = message.get("id") or record["uuid"]
        if mid in seen or message.get("model") == "<synthetic>":
            continue
        seen.add(mid)
        yield Message(id=mid, model=message.get("model") or "?", usage=message.get("usage") or {}, **_where(path, record))


REFUSALS = ("NOT DONE", "NOT SHOWN")  # how `codescout box` starts a refusal


def _failure(block):
    content = block.get("content")
    if block.get("is_error"):  # Claude Code's own Bash marks every exit code other than 0
        return "exit" if re.match(r"Exit code -?\d", _text(content)) else "tool_error"
    first = content if isinstance(content, str) else next(
        (b.get("text") or "" for b in content or [] if isinstance(b, dict) and b.get("type") == "text"), "")
    if first.startswith(REFUSALS):
        return "refused"
    first = first.lstrip()
    if not first.startswith("{"):
        return None
    try:  # raw_decode: more text can follow the JSON answer
        answer, _ = json.JSONDecoder().raw_decode(first)
    except ValueError:
        return None
    # The text decides before the exit code: a refusal that went through a pipe ends with 0.
    if answer.get("ok") is False or answer.get("success") is False or str(answer.get("stdout")).startswith(REFUSALS):
        return "refused"
    if answer.get("timed_out"):
        return "timeout"
    return "exit" if answer.get("exit_code") else None


def tool_calls(since=None, project=None, session=None):
    """Tool calls, once each, with their result. The calls that have no result come last."""
    seen, waiting = set(), {}
    # `project` is about the call: a command that leaves the project has its result under another folder.
    for path, record in _read(since, None, session, ('"tool_',)):
        for block in _blocks(record, "tool_use"):
            tid = block.get("id")
            if tid not in seen and _inside(record.get("cwd") or "", project):
                seen.add(tid)
                waiting[tid] = Call(id=tid, name=block.get("name") or "?", input=block.get("input") or {},
                                    result=None, failure=None, **_where(path, record))
        for block in _blocks(record, "tool_result"):
            text = _text(block.get("content"))
            if text.startswith("Fork started"):  # the fork's own copy of the call; the answer comes later
                continue
            call = waiting.pop(block.get("tool_use_id"), None)
            if call:
                call.result, call.failure = text, _failure(block)
                yield call
    yield from waiting.values()


def prompts(since=None, project=None, session=None):
    """User messages that are not tool results: what a person typed, and what the harness sent."""
    for path, record in _read(since, project, session, ('"user"', '"queued_command"')):
        queued = record.get("attachment")
        if record.get("type") == "attachment" and isinstance(queued, dict) and queued.get("type") == "queued_command":
            text, origin = _text(queued.get("prompt")), queued.get("origin")
        elif record.get("type") == "user" and not any(_blocks(record, "tool_result")):
            text, origin = _text(_content(record)), record.get("origin")
        else:
            continue
        human = isinstance(origin, dict) and origin.get("kind") == "human"
        yield Prompt(text=text, human=human, **_where(path, record))


def _since_text(text):
    try:
        parse_since(text)
    except ValueError as error:
        raise argparse.ArgumentTypeError(str(error)) from None
    return text


def _git(*args):
    try:
        return subprocess.run(["git", *args], capture_output=True, text=True).stdout.splitlines()
    except OSError:
        return []


def repository():
    """The folders of this repository: the one you are in, then its other worktrees."""
    top = (_git("rev-parse", "--show-toplevel") or [os.getcwd()])[0]
    trees = [line[len("worktree "):] for line in _git("worktree", "list", "--porcelain") if line.startswith("worktree ")]
    return list(dict.fromkeys([top, *trees]))


def add_filters(parser):
    """Add --since, --session and --all-projects to an argparse parser."""
    parser.add_argument("--since", default="7d", type=_since_text, help="7d (default), 24h or 2026-12-01")
    parser.add_argument("--session", help="the start of a session id")
    parser.add_argument("--all-projects", action="store_true", help="default: this repository only")


def filters(args):
    """The parsed flags as the arguments of records, messages, tool_calls and prompts."""
    return {"since": parse_since(args.since), "session": args.session,
            "project": None if args.all_projects else repository()}


def scope_line(args):
    """One line that says what was read. Print it first: a number without its scope misleads."""
    count, (top, *others) = len(profiles()), repository()
    trees = f" and {len(others)} other worktree{'' if len(others) == 1 else 's'}" if others else ""
    where = "all projects" if args.all_projects else f"{top}{trees}"
    session = f", session {args.session}" if args.session else ""
    return f"scope: Claude Code, {count} profile{'' if count == 1 else 's'}, {where}, since {args.since}{session}"


if __name__ == "__main__":
    print(f"reader version {READER_VERSION}")
    for folder in profiles():
        print(folder)
    print(f"{len(files())} transcript files")
