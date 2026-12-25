"""The transcript reader that the other scripts import. The transcripts-miner skill owns this file: fix it there.

    import tx
    for call in tx.tool_calls(since=tx.parse_since("7d"), project="/path/to/repo"):
        print(call.name, call.failure)

It reads Claude Code transcripts (`<profile>/projects/**/*.jsonl`) and writes nothing. Sessions are copied
between profiles and forks repeat earlier turns, so a record counts once by `uuid`, usage once by message id,
and a tool call once by its id. A repeated turn belongs to the file with the oldest modification time.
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

READER_VERSION = 1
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

    `failure`: "tool_error" (the harness marked it), "refused" (the tool said no in its answer), "exit" (a
    command ended with a code other than 0, which is often a normal answer), or None.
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
    """One user message that holds no tool result. `human` is False for hooks, notifications and briefs."""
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
        found = [Path(p) for p in fixed.split(os.pathsep) if p]
    else:
        config = os.environ.get("CLAUDE_CONFIG_DIR")
        home = Path.home()
        found = [Path(config).expanduser()] if config else []
        found += [home / ".claude", *sorted(home.glob(".claude-*"))]
    return list(dict.fromkeys(p.resolve() for p in found if (p / "projects").is_dir()))


def files(since=None):
    """The transcript files written since `since`, the oldest modification time first."""
    dated = []
    for profile in profiles():
        for path in (profile / "projects").rglob("*.jsonl"):
            try:
                dated.append((path.stat().st_mtime, str(path), path))
            except OSError:  # deleted since the listing
                continue
    return [path for mtime, _, path in sorted(dated) if since is None or mtime >= since.timestamp()]


def parse_since(text):
    """`7d`, `24h` or an ISO date or time (UTC when it names no zone)."""
    back = re.fullmatch(r"(\d+)([dh])", text)
    if back:
        return datetime.now(timezone.utc) - timedelta(**{{"d": "days", "h": "hours"}[back[2]]: int(back[1])})
    if not re.match(r"\d{4}-\d{2}-\d{2}", text):
        raise ValueError(f"{text!r} is not a time: use 7d, 24h or 2026-12-01")
    when = datetime.fromisoformat(text)
    return when if when.tzinfo else when.replace(tzinfo=timezone.utc)


def _time(record):
    try:
        return datetime.fromisoformat(record["timestamp"])
    except (KeyError, TypeError, ValueError):
        return None


def _read(since=None, project=None, session=None, marker='"uuid"'):
    """Yield (path, record) once per uuid, from the lines that hold `marker`."""
    seen = set()
    root = str(project).rstrip("/") if project else None
    for path in files(since):
        try:
            handle = open(path, encoding="utf-8", errors="replace")
        except OSError:
            continue
        with handle:
            for line in handle:
                if marker not in line:
                    continue
                try:
                    record = json.loads(line)
                except ValueError:  # the last line of a session that is being written
                    continue
                if not isinstance(record, dict) or not record.get("uuid") or record["uuid"] in seen:
                    continue
                if session and not str(record.get("sessionId", "")).startswith(session):
                    continue
                cwd = record.get("cwd") or ""
                if root and cwd != root and not cwd.startswith(root + "/"):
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
    return {"session": record.get("sessionId") or path.stem, "agent": _agent(path),
            "project": record.get("cwd") or "", "time": _time(record)}


def messages(since=None, project=None, session=None):
    """Messages of the model, once each: a transcript repeats the whole usage on every line of a message."""
    seen = set()
    for path, record in _read(since, project, session, '"assistant"'):
        message = record.get("message")
        if record.get("type") != "assistant" or not isinstance(message, dict):
            continue
        mid = message.get("id") or record["uuid"]
        if mid in seen or message.get("model") == "<synthetic>":
            continue
        seen.add(mid)
        yield Message(id=mid, model=message.get("model") or "?", usage=message.get("usage") or {}, **_where(path, record))


def _failure(block):
    if block.get("is_error"):
        return "tool_error"
    content = block.get("content")
    first = content if isinstance(content, str) else next(
        (b.get("text") or "" for b in content or [] if isinstance(b, dict) and b.get("type") == "text"), "")
    if first.startswith(("NOT DONE", "NOT SHOWN")):
        return "refused"
    if first.lstrip().startswith("{"):
        try:
            answer = json.loads(first)
        except ValueError:
            return None
        if answer.get("ok") is False:
            return "refused"
        if answer.get("exit_code"):
            return "exit"
    return None


def tool_calls(since=None, project=None, session=None):
    """Tool calls, once each, with their result. The calls that have no result come last."""
    seen, waiting = set(), {}
    for path, record in _read(since, project, session, '"tool_'):
        for block in _blocks(record, "tool_use"):
            tid = block.get("id")
            if tid not in seen:
                seen.add(tid)
                waiting[tid] = Call(id=tid, name=block.get("name") or "?", input=block.get("input") or {},
                                    result=None, failure=None, **_where(path, record))
        for block in _blocks(record, "tool_result"):
            call = waiting.pop(block.get("tool_use_id"), None)
            if call:
                call.result, call.failure = _text(block.get("content")), _failure(block)
                yield call
    yield from waiting.values()


def prompts(since=None, project=None, session=None):
    """User messages that are not tool results: what a person typed, and what the harness sent."""
    for path, record in _read(since, project, session, '"user"'):
        if record.get("type") != "user" or any(_blocks(record, "tool_result")):
            continue
        origin = record.get("origin")
        human = isinstance(origin, dict) and origin.get("kind") == "human"
        yield Prompt(text=_text(_content(record)), human=human, **_where(path, record))


def _since_text(text):
    try:
        parse_since(text)
    except ValueError as error:
        raise argparse.ArgumentTypeError(str(error)) from None
    return text


def _repository():
    try:
        top = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True).stdout.strip()
    except OSError:
        top = ""
    return top or os.getcwd()


def add_filters(parser):
    """Add --since, --session and --all-projects to an argparse parser."""
    parser.add_argument("--since", default="7d", type=_since_text, help="7d (default), 24h or 2026-12-01")
    parser.add_argument("--session", help="the start of a session id")
    parser.add_argument("--all-projects", action="store_true", help="default: this repository only")


def filters(args):
    """The parsed flags as the arguments of records, messages, tool_calls and prompts."""
    return {"since": parse_since(args.since), "session": args.session,
            "project": None if args.all_projects else _repository()}


def scope_line(args):
    """One line that says what was read. Print it first: a number without its scope misleads."""
    count = len(profiles())
    where = "all projects" if args.all_projects else _repository()
    session = f", session {args.session}" if args.session else ""
    return f"scope: {count} profile{'' if count == 1 else 's'}, {where}, since {args.since}{session}"


if __name__ == "__main__":
    print(f"reader version {READER_VERSION}")
    for folder in profiles():
        print(folder)
    print(f"{len(files())} transcript files")
