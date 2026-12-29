"""The transcript reader that the other scripts import. The transcripts-miner skill owns this file: fix it there.

    import tx
    for call in tx.tool_calls(since=tx.parse_since("7d"), project=tx.repository()):
        print(call.name, call.failure)

Every reader takes the same filters: `since` and `until` (times), `project` (folders), `session` (the start of a
session id, or of the `agent-...` id of a subagent) and `contains`. Name what you look for: `session` opens only the
files of that session, and `contains` (plain text from one value, or a piece of the JSON) skips a line before it is
parsed.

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
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path

READER_VERSION = 3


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


@dataclass
class Event:
    """One thing that was said or done. `kind`: "human" (a person typed it), "prompt" (the harness sent it), "said"
    (text of the agent), "call" (`text` is the input, see `flat`) or "result". `name` is the tool of a call or a
    result; it is "" for a result whose call was not read. `failure` is the class of a failed result, as in `Call`."""
    kind: str
    text: str
    name: str
    failure: str | None
    id: str
    session: str
    agent: str | None
    project: str
    time: datetime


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


def files(since=None, session=None):
    """The transcript files written since `since`: main conversations before subagents, then the oldest first.

    A fork subagent repeats the call that started it, so the main conversation must be read first.
    With `session`, only the files of that session, by their names: a session whose own file is gone is not found, also
    when a fork holds its turns. A subagent in the folder of another session is missed (30 of 20,045)."""
    names, dated = (session, f"agent-{session}") if session else ("",), []
    for profile in profiles():
        root = profile / "projects"
        for path in root.rglob("*.jsonl"):
            if not any(part.startswith(names) for part in path.relative_to(root).parts[1:]):
                continue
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


def _roots(project):
    """`project` is a folder, a list of folders, or None for every project."""
    folders = [project] if isinstance(project, (str, Path)) else project or []
    return [os.path.abspath(os.path.expanduser(folder)) for folder in folders]


def _inside(folder, project):
    return not project or any(folder == root or folder.startswith(root.rstrip("/") + "/") for root in _roots(project))


def _holds(line, texts):
    return not texts or any(text in line for text in texts)


def _folders(project):
    """What the line of a record in `project` holds. A folder whose name holds another one needs no test of its own."""
    raws = {raw for root in _roots(project) for raw in _raw(root)}
    return {raw for raw in raws if not any(other != raw and other in raw for other in raws)}


def _raw(text):
    """How a line of JSON can hold `text`: inside a string, with its letters as they are or escaped, or as JSON."""
    forms = [json.dumps(text, ensure_ascii=plain)[1:-1] for plain in (True, False)] + [text, text.replace('": ', '":')]
    return {form.encode("utf-8", "replace") for form in forms}


def flat(value):
    """The input of a call as text to search and to print: a line `<field>: <value>` for each field, with its quotes and
    lines as the agent wrote them."""
    return "\n".join(f"{key}: {item if isinstance(item, str) else json.dumps(item, ensure_ascii=False)}" for key, item in value.items())


def _read(since=None, project=None, session=None, markers=(), until=None, contains=None, bookkeeping=False,
          needed=None):
    """Yield (path, record) once per uuid, from the lines that hold one of `markers` and the text `contains`.

    A line of bookkeeping has no uuid. With `bookkeeping` it counts once per place: the nth time that a file of this
    name holds the same line. `needed` is a further test of the raw line."""
    seen = set()
    markers = [marker.encode() for marker in markers]
    wanted, folders = _raw(contains) if contains else None, _folders(project)
    for path in files(since, session):
        try:
            handle = open(path, "rb")
        except OSError:
            continue
        nth = Counter()
        with handle:
            for line in handle:
                # Cheap tests first: to parse the JSON is most of the work.
                if not bookkeeping and b'"uuid"' not in line or markers and not any(marker in line for marker in markers):
                    continue
                if not _holds(line, wanted) or needed and not needed(line) or not _holds(line, folders):
                    continue
                text = line.decode("utf-8", "replace")
                try:
                    record = json.loads(text)
                except ValueError:  # the last line of a session that is being written
                    continue
                if "\\ud" in text:  # half an emoji is no text that can be printed
                    record = json.loads(json.dumps(record, ensure_ascii=False).encode("utf-8", "replace"))
                if not isinstance(record, dict):
                    continue
                key = record.get("uuid")
                if not key and bookkeeping:
                    nth[line] += 1
                    key = (path.stem, hash(line), nth[line])
                if not key or key in seen:
                    continue
                if session and not path.stem.startswith(f"agent-{session.removeprefix('agent-')}") \
                        and not (_session(record) or path.stem).startswith(session):
                    continue
                if project and not _inside(record.get("cwd") or "", project):
                    continue
                if since or until:
                    when = _time(record)
                    if when is None or since and when < since or until and when >= until:
                        continue
                seen.add(key)
                yield path, record


def records(since=None, project=None, session=None, until=None, contains=None, bookkeeping=False):
    """Raw records (dicts), each once. Use it when the other readers do not hold what you need.

    The reader adds four fields: `_session`, `_agent`, `_time` and `_path`. `bookkeeping` adds the lines with no uuid
    (`queue-operation`, `api-request` and others). Many of them have no time or no folder: `since`, `until` and
    `project` drop those."""
    for path, record in _read(since, project, session, (), until, contains, bookkeeping):
        where = _where(path, record)
        yield {**record, "_session": where["session"], "_agent": where["agent"], "_time": where["time"], "_path": str(path)}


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


def messages(since=None, project=None, session=None, until=None, contains=None):
    """Messages of the model, once each: a transcript repeats the whole usage on every line of a message."""
    seen = set()
    for path, record in _read(since, project, session, ('"assistant"',), until, contains):
        message = record.get("message")
        if record.get("type") != "assistant" or not isinstance(message, dict):
            continue
        mid = message.get("id") or record["uuid"]
        if mid in seen or message.get("model") == "<synthetic>":
            continue
        seen.add(mid)
        yield Message(id=mid, model=message.get("model") or "?", usage=message.get("usage") or {}, **_where(path, record))


CALL = re.compile(rb'"tool_use",\s*"id":\s*"([^"]+)",\s*"name":\s*"([^"]+)"')
RESULT_OF = re.compile(rb'"tool_use_id":\s*"([^"]+)"')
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


def tool_calls(since=None, project=None, session=None, until=None, contains=None):
    """Tool calls, once each, with their result. The calls that have no result come last. `contains` is about the
    name and the input of the call, not about its result."""
    seen, waiting = set(), {}
    wanted, folders = _raw(contains) if contains else None, _folders(project)

    def needed(line):  # a result is worth parsing only when its call was
        if b'"tool_use"' in line and _holds(line, wanted) and _holds(line, folders):
            return True
        return any(found.decode("utf-8", "replace") in waiting for found in RESULT_OF.findall(line))

    # `project` and `until` are about the call: its result can come later, or from another folder.
    for path, record in _read(since, None, session, (), needed=needed):
        for block in _blocks(record, "tool_use"):
            tid, when = block.get("id"), _time(record)
            if tid in seen or not _inside(record.get("cwd") or "", project) or until and (not when or when >= until):
                continue
            call = Call(id=tid, name=block.get("name") or "?", input=block.get("input") or {}, result=None, failure=None,
                        **_where(path, record))
            if contains and contains not in f"{call.name}\n{flat(call.input)}\n{json.dumps(call.input, ensure_ascii=False)}":
                continue
            seen.add(tid)
            waiting[tid] = call
        for block in _blocks(record, "tool_result"):
            text = _text(block.get("content"))
            if text.startswith("Fork started"):  # the fork's own copy of the call; the answer comes later
                continue
            call = waiting.pop(block.get("tool_use_id"), None)
            if call:
                call.result, call.failure = text, _failure(block)
                yield call
    yield from waiting.values()


def _prompt(record):
    """(text, whether a person typed it) of a user message, or None when it holds only tool results."""
    queued = record.get("attachment")
    if record.get("type") == "attachment" and isinstance(queued, dict) and queued.get("type") == "queued_command":
        text, origin = _text(queued.get("prompt")), queued.get("origin")
    elif record.get("type") == "user":
        text, origin = _text(_content(record)), record.get("origin")
        if not text and any(_blocks(record, "tool_result")):
            return None
    else:
        return None
    return text, isinstance(origin, dict) and origin.get("kind") == "human"


def prompts(since=None, project=None, session=None, until=None, contains=None):
    """User messages that are not tool results: what a person typed, and what the harness sent. Claude Code copies a
    prompt into each subagent that runs, with a new uuid and the same time: it counts once."""
    seen = set()
    for path, record in _read(since, project, session, ('"user"', '"queued_command"'), until, contains):
        found = _prompt(record)
        if found and _first(seen, record, path, found[0]):
            yield Prompt(text=found[0], human=found[1], **_where(path, record))


def _first(seen, record, path, text):
    key = (_session(record) or path.stem, record.get("timestamp") or record["uuid"], text)
    return key not in seen and not seen.add(key)


def events(since=None, project=None, session=None, until=None, contains=None):
    """Everything that was said and done: prompts, the agent's text, calls and results, each once, file by file.
    Sort by `time` for a conversation. `contains` keeps the messages that hold the text, each with all its parts."""
    seen, names, wanted = set(), {}, _raw(contains) if contains else None

    def needed(line):  # the call of a result can stand outside `contains` and `since`
        at = line.find(b'"tool_use"')
        while at >= 0:
            call = CALL.match(line, at)
            if call:
                names[call[1]] = call[2]
            at = line.find(b'"tool_use"', at + 1)
        return _holds(line, wanted)

    markers = ('"user"', '"assistant"', '"queued_command"')
    for path, record in _read(since, project, session, markers, until, needed=needed):
        where = _where(path, record)
        found = _prompt(record)
        if found and _first(seen, record, path, found[0]):
            yield Event("human" if found[1] else "prompt", found[0], "", None, record["uuid"], **where)
        for block in _blocks(record, "text") if record.get("type") == "assistant" else ():
            yield Event("said", block.get("text") or "", "", None, record["uuid"], **where)
        for block in _blocks(record, "tool_use"):
            tid = block.get("id")
            if tid not in seen:
                seen.add(tid)
                yield Event("call", flat(block.get("input") or {}), block.get("name") or "?", None, tid, **where)
        for block in _blocks(record, "tool_result"):
            tid, text = block.get("tool_use_id"), _text(block.get("content"))
            if (tid, "result") not in seen and not text.startswith("Fork started"):
                seen.add((tid, "result"))
                yield Event("result", text, names.get(str(tid).encode(), b"").decode(), _failure(block), tid, **where)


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


def add_filters(parser, since="7d"):
    """Add --since, --until, --session and --all-projects to an argparse parser."""
    default = f"{since}, or the start with --session" if since else "the start"
    parser.set_defaults(default_since=since)
    parser.add_argument("--since", type=_since_text, help=f"7d, 24h, 2026-12-01 or 2026-12-01T10:30, in UTC (default: {default})")
    parser.add_argument("--until", type=_since_text, help="only what came before this time")
    parser.add_argument("--session", help="the start of a session id, or of the agent-... id of a subagent")
    parser.add_argument("--all-projects", action="store_true", help="default: this repository only")


def _since(args):
    return args.since or (None if args.session else args.default_since)


def filters(args):
    """The parsed flags as the arguments of every reader. A named session is read whole, in any project."""
    return {"since": parse_since(_since(args)) if _since(args) else None, "until": parse_since(args.until) if args.until else None,
            "session": args.session, "project": None if args.all_projects or args.session else repository()}


def scope_line(args):
    """One line that says what was read. Print it first: a number without its scope misleads."""
    count = len(profiles())
    if args.session:
        where = f"session {args.session}"
    elif args.all_projects:
        where = "all projects"
    else:
        top, *others = repository()
        where = top + (f" and {len(others)} other worktree{'' if len(others) == 1 else 's'}" if others else "")
    when = f", since {_since(args)}" * bool(_since(args)) + f", until {args.until}" * bool(args.until)
    return f"scope: Claude Code, {count} profile{'' if count == 1 else 's'}, {where}{when}, times in UTC"


def widen(args):
    """What to add when nothing was found. A named session is read whole already."""
    if args.session:
        return "Read more without --since and --until." if args.since or args.until else "Check the id: `cost --all-projects --since 30d` lists the sessions."
    return "Read more with --since 30d" + " or --all-projects" * (not args.all_projects) + "."


def expression(text):
    """The type of an argparse argument that is a regular expression."""
    try:
        return re.compile(text)
    except re.error as error:
        raise argparse.ArgumentTypeError(f"not a regular expression: {error}") from None


def literal(pattern):
    """The longest plain text that each match of the expression must hold, for `contains=`, or None when it cannot be
    told. Quotes, `:` and `,` can stand in the text that is searched and not in the raw line, so they end a text."""
    if re.search(r"[|()\[\]{}?*\\]", pattern):
        return None
    return max((part.strip() for part in re.split(r'[.^$+":,\n]', pattern)), key=len) or None


GROUPS = {"day": lambda item: f"{item.time:%Y-%m-%d}" if item.time else "no time", "session": lambda item: item.session[:8],
          "project": lambda item: item.project, "agent": lambda item: "subagent" if item.agent else "main"}


def add_groups(parser, groups, default=None):
    """Add --by: one or more of `groups` (a name and the function that reads it), with a comma between them."""
    def names(text):
        wrong = [name for name in text.split(",") if name not in groups]
        if wrong:
            raise argparse.ArgumentTypeError(f"{wrong[0]!r} is not one of {', '.join(groups)}")
        return text.split(",")
    parser.add_argument("--by", type=names, default=default, help=f"count by one or more of: {', '.join(groups)} (for example {','.join(list(groups)[:2])})")


def print_counts(counts, top):
    """Rows of `<count> <group> ...`, the largest first; a count by day alone is in the order of time, the newest last."""
    days = all(len(key) == 1 and re.fullmatch(r"\d{4}-\d\d-\d\d", key[0]) for key in counts)
    ranked = sorted(counts.items(), key=lambda item: item[0] if days else (-item[1], item[0]))
    for key, count in ranked[-top:] if days else ranked[:top]:
        print(count, *key)
    if len(ranked) > top:
        print(f"({len(ranked) - top} more rows: --top {len(ranked)})")


def short(text, size=160):
    """A text on one line, cut at `size` characters; 0 is the whole text, as it was written."""
    if not size:
        return text
    line = " ".join(text.split())
    return line if len(line) <= size else line[:size] + "…"


if __name__ == "__main__":
    print(f"reader version {READER_VERSION}")
    for folder in profiles():
        print(folder)
    print(f"{len(files())} transcript files")
