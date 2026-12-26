#!/usr/bin/env python3
"""Record what Claude Code sends to a hook, so that the tests of our hooks run on real payloads.

usage: record-hook-payloads.py           one headless Haiku session in a throwaway repository, at most 0.25 USD; the recordings are
                                         replaced and the changes of shape printed. exit 0 same shapes, 1 changes, 2 nothing written
       record-hook-payloads.py --check   free: one line when the recordings are old and of another version than the installed one

The recordings are tests/fixtures/claude-code-payloads/<case>.json; `_recorded.json` there holds the version and the day. The model
only makes the tool calls that the prompt lists: what is recorded is written by Claude Code. Needs a logged-in `claude`, and `codescout`.
Paths, ids and times are replaced; a payload that still holds the home directory, the user name or a mail address is refused.
After a change of shape run the tests of the hooks: tests/test_hook_payloads.py names a hook that reads a field no recording holds.

Not recorded: PreCompact (a run of this length does not compact), what Claude Code hands to a mod (codescout-companion/hooks/register.ts),
and the payloads of other hosts.
"""
import getpass
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RECORDINGS = Path(os.environ.get("HOOK_PAYLOADS_DIR") or ROOT / "tests" / "fixtures" / "claude-code-payloads")
MAX_USD = "0.25"
STALE_DAYS = 14  # a new version comes out most days: a notice at each one would not be read
SHELL = "mcp__codescout__run_command"
# case: (event, tool, a text its command holds, made by a subagent)
CASES = {
    "session-start": ("SessionStart", None, "", False),
    "user-prompt-submit": ("UserPromptSubmit", None, "", False),
    "pre-bash": ("PreToolUse", "Bash", "4 passed", False),
    "pre-write": ("PreToolUse", "Write", "", False),
    "pre-mcp": ("PreToolUse", SHELL, "seq 1", False),
    "bash-pass": ("PostToolUse", "Bash", "4 passed", False),
    "bash-fail": ("PostToolUseFailure", "Bash", "1 failed", False),
    "write": ("PostToolUse", "Write", "", False),
    "mcp-buffered": ("PostToolUse", SHELL, "seq 1", False),
    "mcp-test-fail": ("PostToolUse", SHELL, "cargo test", False),
    "mcp-job-start": ("PostToolUse", SHELL, "sleep 1", False),
    "mcp-refused": ("PostToolUse", "mcp__codescout__read_file", "", False),
    "subagent-start": ("SubagentStart", None, "", True),
    "subagent-bash": ("PostToolUse", "Bash", "from-the-subagent", True),
    "subagent-stop": ("SubagentStop", None, "", True),
    "stop": ("Stop", None, "", False),
    "session-end": ("SessionEnd", None, "", False),
}
PROMPT = """This is a recording of tool calls. Make exactly these calls, in this order, one at a time, each once. Some of them fail on purpose: go on with the next one. Explain nothing.
1. Bash: echo '== 4 passed in 0.10s =='
2. Bash: echo '== 1 failed, 3 passed in 0.10s =='; exit 1
3. Write: the file note.txt in the current directory, with the text hello
4. mcp__codescout__run_command with command: seq 1 4000
5. mcp__codescout__run_command with command: cargo test
6. mcp__codescout__run_command with command: sleep 1  and run_in_background: true
7. mcp__codescout__read_file with path: missing.txt
8. Agent, subagent_type general-purpose, not in the background, with the prompt: Run this one Bash command and then stop: echo from-the-subagent
Then answer with the word done."""
FAKE_CARGO = """#!/bin/sh
echo 'running 400 tests'
i=1; while [ $i -le 4 ]; do echo "test t$i ... FAILED"; i=$((i+1)); done
echo 'test result: FAILED. 396 passed; 4 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.10s'
echo 'error: test failed, to rerun pass `--lib`' >&2
exit 101
"""
MACHINE_PATH = r"/(?:home|Users|root|tmp|private|var/folders)/"
TAP = "import sys\nraw = sys.stdin.read()\nwith open(sys.argv[1], 'a') as f:\n    f.write(raw.strip() + '\\n')\n"
IDS = {
    "session_id": "11111111-1111-4111-8111-111111111111",
    "prompt_id": "22222222-2222-4222-8222-222222222222",
    "agent_id": "a3333333333333333",
    "tool_use_id": "toolu_4444444444444444",
}


# (file, field) read in a module that the hook hands its payload to.
READ_IN_A_LIB = (
    ("codescout-companion/hooks/agent-guide-snapshot.mjs", "agent_id"),  # lib.mjs, agentIdOrComplain
    ("codescout-companion/hooks/agent-guide-restore.mjs", "agent_id"),
    ("codescout-companion/hooks/wake-on-job-end.mjs", "tool_use_id"),  # background-wake/intake.mjs
    ("sdd/hooks/review-guard.mjs", "tool_name"),  # lib.mjs, normalizedToolName
)


class Incomplete(Exception):
    """The run did not produce every case."""


class Leak(Exception):
    """A payload holds something of this machine."""


def pick(events):
    """{case: payload}, the first event that fits each case."""
    got = {}
    for name, (event, tool, text, subagent) in CASES.items():
        for e in events:
            made_by_subagent = bool(e.get("agent_id"))
            if (e.get("hook_event_name"), e.get("tool_name")) == (event, tool) and made_by_subagent == subagent \
                    and text in str((e.get("tool_input") or {}).get("command", "")):
                got[name] = e
                break
    if missing := [name for name in CASES if name not in got]:
        raise Incomplete(f"the run has no event for: {', '.join(missing)}")
    return got


def clean(payload, top):
    """The payload without the paths, ids and times of the run."""
    swaps = [(payload[key], fixed) for key, fixed in IDS.items() if payload.get(key)] + [(top, "/probe")]

    def walk(value, key=""):
        if isinstance(value, dict):
            return {walk(k): walk(v, k) for k, v in value.items()}
        if isinstance(value, list):
            return [walk(v) for v in value]
        if key == "duration_ms":
            return 1
        if not isinstance(value, str):
            return value
        if key.endswith("transcript_path"):
            return "/probe/transcript.jsonl"
        for old, new in swaps:
            value = value.replace(old, new)
        value = re.sub(r"/[^\s\"\\]*/codescout-bg/[\w-]+\.json", "/probe/codescout-bg/job.json", value)
        return re.sub(r"@(bg|cmd|tool|file)_[0-9a-f]{8}\b", r"@\1_00000000", value)

    got = walk(payload)
    text = json.dumps(got)
    words = [("the user name", getpass.getuser()), ("the host name", socket.gethostname())]
    for what, pattern in (*((what, rf"(?<![a-z0-9]){re.escape(word)}(?![a-z0-9])") for what, word in words if word),
                          ("the home directory", re.escape(str(Path.home()))), ("a path of a machine", MACHINE_PATH),
                          ("a mail address", r"[\w.+-]+@[\w-]+\.\w+")):
        if found := re.search(pattern, text, re.IGNORECASE):
            raise Leak(f"{payload.get('hook_event_name')} {payload.get('tool_name', '')}: {what} in ...{text[max(0, found.start() - 60):found.start()]}")
    return got


def shape(value, path=""):
    """{dotted path: type}. The model writes tool_input, so nothing below it counts."""
    kind = {dict: "object", list: "array", str: "string", bool: "boolean", int: "number", float: "number", type(None): "null"}[type(value)]
    got = {path: kind} if path else {}
    if path == "tool_input":
        return got
    if isinstance(value, dict):
        for k, v in value.items():
            got.update(shape(v, f"{path}.{k}" if path else k))
    elif isinstance(value, list):
        for v in value:
            got.update(shape(v, f"{path}[]"))
    return got


def compare(old, new):
    """What changed between two sets of recordings, one line for each change."""
    lines = []
    for case in sorted({*old, *new}):
        if case not in new or case not in old:
            lines.append(f"{case}: the case is {'gone' if case not in new else 'new'}")
            continue
        was, now = shape(old[case]), shape(new[case])
        for path in sorted({*was, *now}):
            if path not in now:
                lines.append(f"{case}: {path} is gone")
            elif path not in was:
                lines.append(f"{case}: {path} is new")
            elif was[path] != now[path]:
                lines.append(f"{case}: {path} is {now[path]}, was {was[path]}")
    return lines


def hook_fields():
    """[(file, field, events)]: the top-level payload fields that our command hooks read, and the events each file is registered for.

    Read from the text: `input.x`, `input['x']` and `{ x } = input` in a hook file, and READ_IN_A_LIB. Buddy and session-bridge have one
    entry for all their events, so a field that only one of these events loses is seen by the comparison of a new recording, not here.
    """
    got = set()
    for registry in sorted(ROOT.glob("*/hooks/hooks.json")):
        plugin, every, scripts = registry.parents[1], set(), {}
        for event, groups in json.loads(registry.read_text()).get("hooks", {}).items():
            for command in (h.get("command", "") for g in groups for h in g["hooks"]):
                every.add(event)
                if script := re.search(r"/hooks/([\w-]+\.mjs)", command):
                    scripts.setdefault(plugin / "hooks" / script[1], set()).add(event)
        sources = {(path, r"""\binput(?:\??\.|(?:\?\.)?\[["'])([A-Za-z_]+)"""): events for path, events in scripts.items()}
        if plugin.name == "buddy":  # one entry for every event, over the modules in scripts/
            sources.update({(p, r"""\bevent(?:\.get\(|\[)["'](\w+)"""): every for p in (plugin / "scripts").glob("*.py")})
        if plugin.name == "session-bridge":
            sources[(plugin / "mcp-server" / "src" / "hook.rs", None)] = every
        for (path, pattern), events in sources.items():
            text, file = path.read_text(), path.relative_to(ROOT).as_posix()
            if pattern is None:
                text, pattern = re.search(r"pub struct HookInput \{(.*?)\n\}", text, re.S)[1], r"pub (\w+):"
            fields = re.findall(pattern, text) + [field for f, field in READ_IN_A_LIB if f == file]
            for names in re.findall(r"\{([^{}]*)\}\s*=\s*input\b", text):
                fields += re.findall(r"(?:^|,)\s*(\w+)", names)
            got |= {(file, field, frozenset(events)) for field in fields}
    return sorted(got, key=lambda r: (r[0], r[1]))


def load():
    return {p.stem: json.loads(p.read_text()) for p in RECORDINGS.glob("*.json") if not p.stem.startswith("_")}


def check(today):
    """The notice, or "" when there is nothing to say. Claude Code is asked for its version only when the recordings are old."""
    try:
        made = json.loads((RECORDINGS / "_recorded.json").read_text())
        old = (today - date.fromisoformat(made["recorded"])).days >= STALE_DAYS
    except (OSError, ValueError, KeyError):
        return ""
    version = installed_version() if old else ""
    if version in ("", made.get("claude_code")):
        return ""
    return (f"▷ Hook payloads were recorded on Claude Code {made.get('claude_code')}, installed is {version}: "
            f"run scripts/record-hook-payloads.py (one Haiku session, at most {MAX_USD} USD)")


def installed_version():
    try:
        out = subprocess.run(["claude", "--version"], stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=5).stdout
    except (OSError, ValueError, subprocess.SubprocessError):
        return ""
    found = re.match(r"\d+(?:\.\d+)+", out)
    return found[0] if found else ""


def session(top):
    """Run the session. Returns (events, version, cost)."""
    repo, log, bin_dir = f"{top}/repo", f"{top}/events.jsonl", f"{top}/bin"
    for folder in (repo, bin_dir):
        os.makedirs(folder)
    Path(f"{bin_dir}/cargo").write_text(FAKE_CARGO)
    os.chmod(f"{bin_dir}/cargo", 0o755)
    Path(f"{top}/tap.py").write_text(TAP)
    env = {k: v for k, v in os.environ.items() if not re.match(r"CLAUDE_CODE|CLAUDECODE|CODEX_|ANTIGRAVITY|CODESCOUT_", k)}
    env.update(PATH=f"{bin_dir}:{env['PATH']}", XDG_STATE_HOME=f"{top}/state", XDG_CACHE_HOME=f"{top}/cache", CODESCOUT_RESIDENT_ROOT=f"{top}/resident")
    subprocess.run(["git", "init", "-q", "-b", "main", repo], env=env, check=True)
    tap = {"hooks": [{"type": "command", "command": f"{sys.executable} -I {top}/tap.py {log}"}]}
    done = subprocess.run(
        ["claude", "-p", PROMPT, "--model", "haiku", "--max-budget-usd", MAX_USD, "--setting-sources", "project", "--no-session-persistence",
         "--settings", json.dumps({"hooks": {event: [tap] for event in sorted({c[0] for c in CASES.values()})}}),
         "--mcp-config", json.dumps({"mcpServers": {"codescout": {"command": "codescout", "args": ["start"]}}}), "--strict-mcp-config",
         "--allowedTools", "Bash", "Write", "Agent", "mcp__codescout", "--output-format", "stream-json", "--verbose"],
        cwd=repo, env=env, stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=600)
    lines = [json.loads(line) for line in done.stdout.splitlines() if line.startswith("{")]
    version = next((e["claude_code_version"] for e in lines if e.get("claude_code_version")), "")
    cost = next((e.get("total_cost_usd") or 0.0 for e in reversed(lines) if e.get("type") == "result"), 0.0)
    if not version or not os.path.exists(log):
        raise Incomplete(f"claude did not run: {(done.stderr or done.stdout)[-400:]}")
    return [json.loads(line) for line in Path(log).read_text().splitlines()], version, cost


def record():
    top = os.path.realpath(tempfile.mkdtemp(prefix="hook-payloads-"))
    try:
        events, version, cost = session(top)
        new = {name: clean(e, top) for name, e in pick(events).items()}
    except (Incomplete, Leak, OSError, subprocess.SubprocessError) as e:
        print(f"NOT RECORDED, nothing was written: {e}", file=sys.stderr)
        return 2
    finally:
        shutil.rmtree(top, ignore_errors=True)
    changes = compare(load(), new)
    RECORDINGS.mkdir(parents=True, exist_ok=True)
    for path in RECORDINGS.glob("*.json"):
        path.unlink()
    for name, payload in {**new, "_recorded": {"claude_code": version, "recorded": date.today().isoformat()}}.items():
        (RECORDINGS / f"{name}.json").write_text(json.dumps(payload, indent=1, ensure_ascii=False) + "\n")
    print(f"recorded {len(new)} payloads of Claude Code {version}, {cost:.3f} USD, in {RECORDINGS}")
    for line in changes:
        print(f"  {line}")
        lost = re.match(r"([\w-]+): (\w+).* (?:is gone|, was .*)$", line)
        if lost and lost[1] in new:
            for file, field, on in hook_fields():
                if field == lost[2] and CASES[lost[1]][0] in on:
                    print(f"      read by {file}")
    return 1 if changes else 0


def main(argv):
    if argv == ["--check"]:
        if line := check(date.today()):
            print(line)
        return 0
    if argv:
        print(__doc__, file=sys.stderr)
        return 2
    return record()


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
