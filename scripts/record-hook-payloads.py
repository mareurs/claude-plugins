#!/usr/bin/env python3
"""Record what Claude Code and Codex send to a hook, so that the tests of our hooks run on real payloads.

usage: record-hook-payloads.py           two headless Haiku sessions in a throwaway repository, at most 0.25 USD each; the recordings are
                                         replaced and the changes of shape printed. exit 0 same shapes, 1 changes, 2 nothing written
       record-hook-payloads.py --codex   free: `codex exec` against a scripted model, no login; the same output and exit codes
       record-hook-payloads.py --check   free: one line for each host whose recordings are old and of another version than the installed one

Codex: scripts/codex_payloads.py, recordings in tests/fixtures/codex-payloads. Beside the cases it writes matches.json (the tools that each
matcher of our Codex hooks matched) and accepts.json (the output forms that Codex acts on). tests/test_codex_payloads.py reads them.

Claude Code: the recordings are tests/fixtures/claude-code-payloads/<case>.json; `_recorded.json` there holds the version and the day. The model
only makes the tool calls that the prompt lists: what is recorded is written by Claude Code. Needs a logged-in `claude`, and `codescout`.
Paths, ids and times are replaced; a payload that still holds the home directory, the user name or a mail address is refused.
After a change of shape run the tests of the hooks: tests/test_hook_payloads.py names a hook that reads a field no recording holds.

script-read.json is a Read that a Code Mode script made. Only its id tells it from a call of the model (isScriptCall in
hooks/core/mod-input.mjs of the companion), so each id keeps its prefix, and a new prefix is a change. Code Mode is off behind a
gateway: this first, small session needs a profile that is logged in to Claude itself.

mod-<case>.json holds the same call as a mod sees it, mod-host.json the answers of `$` that the companion's mod reads.
hooks/core/mod-input.test.mjs of the companion holds the two views against each other.

Not recorded: PreCompact of Claude Code (a run of this length does not compact), Grep and Glob (not every build has these tools), other hosts.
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

import codex_payloads as codex

ROOT = Path(__file__).resolve().parents[1]
RECORDINGS = Path(os.environ.get("HOOK_PAYLOADS_DIR") or ROOT / "tests" / "fixtures" / "claude-code-payloads")
CODEX_RECORDINGS = RECORDINGS.parent / "codex-payloads"
TABLES = ("matches", "accepts")  # of Codex: compared by value, not by shape
MAX_USD = "0.25"
STALE_DAYS = 14  # a new version comes out most days: a notice at each one would not be read
SHELL = "mcp__codescout__run_command"
TOKEN = "CLAUDE_CODE_OAUTH_TOKEN"
# case: (event, tool, a text its input holds (the event, when it has no input), made by a subagent)
CASES = {
    "session-start": ("SessionStart", None, "", False),
    "user-prompt-submit": ("UserPromptSubmit", None, "", False),
    "pre-bash": ("PreToolUse", "Bash", "4 passed", False),
    "pre-write": ("PreToolUse", "Write", "", False),
    "pre-mcp": ("PreToolUse", SHELL, "seq 1", False),
    "bash-pass": ("PostToolUse", "Bash", "4 passed", False),
    "bash-fail": ("PostToolUseFailure", "Bash", "1 failed", False),
    "write": ("PostToolUse", "Write", "", False),
    "read": ("PostToolUse", "Read", "lines.txt", False),
    "read-range": ("PostToolUse", "Read", '"offset": 2', False),
    "edit": ("PostToolUse", "Edit", "", False),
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
SCRIPT_CASE = "script-read"
SCRIPT_PROMPT = "Call the REPL tool once, with exactly this code, and make no other call: self.log(await Read({file_path: 'lines.txt'}))"
# Of these calls a mod saw the envelope and the result as well: mod-<case>.json holds {call, result, agent}.
MOD_CASES = ("bash-pass", "bash-fail", "write", "read", "read-range", "edit", "mcp-buffered", "mcp-test-fail", "mcp-job-start", "mcp-refused", "subagent-bash")
PROMPT = """This is a recording of tool calls. Make exactly these calls, in this order, one at a time, each once. Some of them fail on purpose: go on with the next one. Explain nothing.
1. Bash: echo '== 4 passed in 0.10s =='
2. Bash: echo '== 1 failed, 3 passed in 0.10s =='; exit 1
3. Write: the file note.txt in the current directory, with the text hello
4. Read: the file lines.txt
5. Read: the file lines.txt, with offset 2 and limit 2
6. Edit: the file note.txt, replace hello with bye
7. mcp__codescout__run_command with command: seq 1 4000
8. mcp__codescout__run_command with command: cargo test
9. mcp__codescout__run_command with command: sleep 1  and run_in_background: true
10. mcp__codescout__read_file with path: missing.txt
11. Agent, subagent_type general-purpose, not in the background, with the prompt: Run this one Bash command and then stop: echo from-the-subagent
Then answer with the word done."""
FAKE_CARGO = """#!/bin/sh
echo 'running 400 tests'
i=1; while [ $i -le 4 ]; do echo "test t$i ... FAILED"; i=$((i+1)); done
echo 'test result: FAILED. 396 passed; 4 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.10s'
echo 'error: test failed, to rerun pass `--lib`' >&2
exit 101
"""
MACHINE_PATH = r"/(?!root/probe\b)(?:home|Users|root|tmp|private|var/folders)/"  # /root/probe: how Codex names the agent `probe`
TAP = "import sys\nraw = sys.stdin.read()\nwith open(sys.argv[1], 'a') as f:\n    f.write(raw.strip() + '\\n')\n"
# The mod that records: each tool call as a mod gets it, and what the nouns of `$` that the companion's mod reads answer. Of an agent and
# of the session only the fields it reads: the others come and go from one run to the next.
TAP_MOD = """
import type { Register } from 'claude-code'
let n = 0
const put = async ($: any, kind: string, value: unknown) => $.fs.write('OUT/' + String(++n).padStart(3, '0') + '-' + kind, JSON.stringify(value))
const brief = (d: any) => ({ ...d, description: String(d.description).slice(0, 40) })
const agentOf = (a: any) => (a ? { id: a.id, type: a.type, cwd: a.cwd } : null)
export const register: Register = on => {
  on('session.start', async ($: any, e: any, next: any) => {
    const env = await $.process.hookEnv()
    await put($, 'host', {
      'session.info': { platform: (await $.session.info()).platform },
      'process.hookEnv': Object.fromEntries(['CLAUDE_PLUGIN_DATA', 'CLAUDE_PID', 'CLAUDE_PROJECT_DIR'].filter(k => typeof env[k] === 'string').map(k => [k, 'set'])),
      'process.run': await $.process.run(['sh', '-c', 'echo out; echo err >&2; exit 3']),
      'fs.list': await $.fs.list(await $.session.cwd()),
    })
    return next(e)
  })
  on('agent.spawn', async ($: any, e: any, next: any) => (await put($, 'host', { 'agent.spawn': e }), next(e)))
  on('tool.describe', { tool: 'mcp__codescout__run_command' }, async ($: any, e: any, next: any) => {
    const r = await next(e)
    await put($, 'host', { 'tool.describe': brief(r) })
    return r
  })
  on('tool.call', async ($: any, e: any, next: any) => {
    const agent = e.agentId ? agentOf((await $.agent.list()).find((a: any) => a.id === e.agentId)) : null
    if (e.tool === 'Read' && e.offset === undefined) {
      const mcp = (tool: string, args: any) => $.mcp.call('codescout', tool, args)
      await put($, 'host', {
        'tool.list': (await $.tool.list()).filter((t: any) => ['Bash', 'mcp__codescout__run_command'].includes(t.name)).map(brief),
        'mcp.call': {
          run_command: await mcp('run_command', { command: "echo '== 4 passed in 0.10s =='" }),
          read_file: await mcp('read_file', { path: e.file_path }),
          read_file_range: await mcp('read_file', { path: e.file_path, offset: 2, limit: 2 }),
          read_file_head: await mcp('read_file', { path: 'n300.txt' }),
          read_file_outline: await mcp('read_file', { path: 'n3000.txt' }),
          read_file_cut: await mcp('read_file', { path: 'n3000.txt', offset: 11, limit: 2500 }),
          read_file_json_outline: await mcp('read_file', { path: 'big.json' }),
          read_file_wide: await mcp('read_file', { path: 'wide.txt', offset: 2, limit: 1 }),
          read_file_wide_more: await mcp('read_file', { path: 'wide.txt', offset: 2, limit: 3 }),
          read_file_past: await mcp('read_file', { path: 'n300.txt', offset: 900, limit: 2 }),
          read_file_empty: await mcp('read_file', { path: 'empty.txt' }),
          read_file_md_range: await mcp('read_file', { path: 'doc.md', offset: 3, limit: 1 }),
          read_file_md_past: await mcp('read_file', { path: 'doc.md', offset: 90, limit: 1 }),
        },
      })
    }
    const result = await next(e)
    await put($, 'call', { call: e, result, agent })
    return result
  })
}
"""
HOST_NOUNS = sorted(set(re.findall(r"'([a-z]+\.[a-zA-Z]+)': ", TAP_MOD)))
ENVELOPE = ("tool", "tool_use_id", "agentId", "consent", "requestMeta")  # RESERVED of the companion's hooks/core/mod-input.mjs
IDS = {
    "session_id": "11111111-1111-4111-8111-111111111111",
    "prompt_id": "22222222-2222-4222-8222-222222222222",
    "turn_id": "55555555-5555-4555-8555-555555555555",
    "agent_id": "a3333333333333333",
    "tool_use_id": "4444444444444444",  # after the prefix of the real id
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


def pick(events, cases=CASES):
    """{case: payload}, the first event that fits each case. A call that a mod makes (`$.mcp.call`) sends events too: they are left out."""
    events = [e for e in events if not str(e.get("tool_use_id", "")).startswith("toolu_plugin_")]
    got = {}
    for name, (event, tool, text, subagent) in cases.items():
        for e in events:
            made_by_subagent = bool(e.get("agent_id"))
            if (e.get("hook_event_name"), e.get("tool_name")) == (event, tool) and made_by_subagent == subagent \
                    and text in json.dumps(e.get("tool_input", e)):
                got[name] = e
                break
    if missing := [name for name in cases if name not in got]:
        raise Incomplete(f"the run has no event for: {', '.join(missing)}")
    return got


def pick_mod(picked, mod):
    """{mod-<case>: what the mod saw of the same call}, and mod-host."""
    calls = {c["call"].get("tool_use_id"): c for kind, c in mod if kind == "call"}
    got = {f"mod-{name}": calls[picked[name]["tool_use_id"]] for name in MOD_CASES if picked[name]["tool_use_id"] in calls}
    host = {k: v for kind, part in mod if kind == "host" for k, v in part.items()}
    missing = [f"mod-{name}" for name in MOD_CASES if f"mod-{name}" not in got]
    missing += [f"mod-host {noun}" for noun in HOST_NOUNS if noun not in host]
    if missing:
        raise Incomplete(f"the mod did not record: {', '.join(missing)}")
    return {**got, "mod-host": host}


def pick_script(events, said=""):
    """The Read that a script made. Only a run of one Read and then its script counts: a Read of the model's own looks the same but for
    its id, which is what this case records, so the id cannot be used to tell them apart."""
    calls = [(e.get("hook_event_name"), e.get("tool_name")) for e in events]
    if calls != [("PostToolUse", "Read"), ("PostToolUse", "REPL")] or "Read(" not in str(events[1]["tool_input"].get("code")):
        raise Incomplete(f"the Code Mode run has no event for: {SCRIPT_CASE}. Its calls: {calls}. {said}")
    return events[0]


def fixed_id(key, value):
    return (re.match(r"(?:.*_)?", value)[0] if key == "tool_use_id" else "") + IDS[key]


def clean(payload, top, events=None):
    """The payload without the paths, ids and times of the run; the ids are those of `events`, by default of the payload."""
    ids = {(e[key], fixed_id(key, e[key])) for e in events or [payload] for key in IDS if e.get(key)}
    swaps = [(top, "/probe"), *sorted(ids, key=lambda swap: -len(swap[0]))]

    def walk(value, key=""):
        if isinstance(value, dict):
            return {walk(k): walk(v, k) for k, v in value.items()}
        if isinstance(value, list):
            return [walk(v) for v in value]
        if key in ("duration_ms", "mtimeMs"):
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
    if (token := os.environ.get(TOKEN)) and token in text:  # first: the refusals below print the text before what they found
        raise Leak(f"{payload.get('hook_event_name')} {payload.get('tool_name', '')}: the login token")
    words = [("the user name", getpass.getuser()), ("the host name", socket.gethostname())]
    for what, pattern in (*((what, rf"(?<![a-z0-9]){re.escape(word)}(?![a-z0-9])") for what, word in words if word),
                          ("the home directory", re.escape(str(Path.home()))), ("a path of a machine", MACHINE_PATH),
                          ("a mail address", r"[\w.+-]+@[\w-]+\.\w+")):
        if found := re.search(pattern, text, re.IGNORECASE):
            raise Leak(f"{payload.get('hook_event_name')} {payload.get('tool_name', '')}: {what} in ...{text[max(0, found.start() - 60):found.start()]}")
    return got


def shape(value, path=""):
    """{dotted path: type}. What the model writes does not count: tool_input, and in the view of a mod the keys of a call that are not the envelope's."""
    kind = {dict: "object", list: "array", str: "string", bool: "boolean", int: "number", float: "number", type(None): "null"}[type(value)]
    got = {path: kind} if path else {}
    if path == "agent.spawn.description" or path.startswith("call.") and path.split(".")[1] not in ENVELOPE:
        return {}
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
        if case in TABLES:
            lines += [f"{case}: `{key}` is {new[case].get(key)}, was {old[case].get(key)}" for key in sorted({*old[case], *new[case]})
                      if old[case].get(key) != new[case].get(key)]
            continue
        was, now = shape(old[case]), shape(new[case])
        for path in sorted({*was, *now}):
            if path not in now:
                lines.append(f"{case}: {path} is gone")
            elif path not in was:
                lines.append(f"{case}: {path} is new")
            elif was[path] != now[path]:
                lines.append(f"{case}: {path} is {now[path]}, was {was[path]}")
        ids = [side[case].get("tool_use_id") for side in (new, old)]
        if None not in ids and ids[0] != ids[1]:  # their prefix differs
            lines.append(f"{case}: tool_use_id is {ids[0]}, was {ids[1]}")
    return lines


def hook_fields(registries=None):
    """[(file, field, events)]: the top-level payload fields that our command hooks read, and the events each file is registered for.
    `registries` are the hook files to follow, by default those of Claude Code.

    Read from the text: `input.x`, `input['x']` and `{ x } = input` in a hook file, and READ_IN_A_LIB. Buddy and session-bridge have one
    entry for all their events, so a field that only one of these events loses is seen by the comparison of a new recording, not here.
    """
    got = set()
    for registry in registries or sorted(ROOT.glob("*/hooks/hooks.json")):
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


def load(folder=None):
    return {p.stem: json.loads(p.read_text()) for p in (folder or RECORDINGS).glob("*.json") if not p.stem.startswith("_")}


def check(today):
    """The notices, or "" when there is nothing to say. A host is asked for its version only when its recordings are old."""
    lines = []
    for folder, key, command, name, run in (
            (RECORDINGS, "claude_code", "claude", "Claude Code", f"scripts/record-hook-payloads.py (two Haiku sessions, at most {MAX_USD} USD each)"),
            (CODEX_RECORDINGS, "codex", "codex", "Codex", "scripts/record-hook-payloads.py --codex (free)")):
        try:
            made = json.loads((folder / "_recorded.json").read_text())
            old = (today - date.fromisoformat(made["recorded"])).days >= STALE_DAYS
        except (OSError, ValueError, KeyError):
            continue
        version = installed_version(command) if old else ""
        if version not in ("", made.get(key)):
            lines.append(f"▷ Hook payloads were recorded on {name} {made.get(key)}, installed is {version}: run {run}")
    return "\n".join(lines)


def installed_version(command):
    """Asked in a throwaway home: `codex --version` makes a folder in its CODEX_HOME."""
    try:
        with tempfile.TemporaryDirectory(prefix="hook-payloads-", ignore_cleanup_errors=True) as home:
            out = subprocess.run([command, "--version"], env={**os.environ, "HOME": home, "CODEX_HOME": home}, stdin=subprocess.DEVNULL,
                                 capture_output=True, text=True, timeout=5).stdout
    except (OSError, ValueError, subprocess.SubprocessError):
        return ""
    found = re.match(r"(?:codex-cli )?(\d+(?:\.\d+)+)", out)
    return found[1] if found else ""


def child_env(top):
    """Without what the calling session set: `process.hookEnv` must show the variables that the recorded Claude Code sets itself.
    The login stays: some profiles have it in TOKEN only."""
    env = {k: v for k, v in os.environ.items()
           if k == TOKEN or not re.match(r"CLAUDE_CODE|CLAUDECODE|CLAUDE_P(?:ID|LUGIN_|ROJECT_DIR)|CODEX_|ANTIGRAVITY|CODESCOUT_", k)}
    return {**env, "PATH": f"{top}/bin:{env['PATH']}", "XDG_STATE_HOME": f"{top}/state", "XDG_CACHE_HOME": f"{top}/cache",
            "CODESCOUT_RESIDENT_ROOT": f"{top}/resident"}


def tail(said):
    """The end of what claude said, for an error message, without the login token."""
    token = os.environ.get(TOKEN)
    return (said.replace(token, "<token>") if token else said)[-400:]


def cost_of(lines):
    return next((e.get("total_cost_usd") or 0.0 for e in reversed(lines) if e.get("type") == "result"), 0.0)


def script_session(top):
    """A session in Code Mode, in a folder of its own. Returns (the event of the Read that its script made, cost).

    Claude Code leaves Code Mode off when ANTHROPIC_BASE_URL is set (2.1.358), so the run goes past a gateway, without its token.
    """
    env = {k: v for k, v in child_env(top).items() if k not in ("ANTHROPIC_BASE_URL", "ANTHROPIC_AUTH_TOKEN")}
    log, folder = Path(top, "script.jsonl"), Path(top, "script")
    folder.mkdir()
    (folder / "lines.txt").write_text("one\ntwo\n")
    Path(top, "tap.py").write_text(TAP)
    tap = {"hooks": [{"type": "command", "command": f"{sys.executable} -I {top}/tap.py {log}"}]}
    settings = {"env": {"CLAUDE_CODE_EXPERIMENTAL_CODE_MODE": "1"}, "hooks": {"PostToolUse": [tap], "PostToolUseFailure": [tap]}}
    done = subprocess.run(
        ["claude", "-p", SCRIPT_PROMPT, "--model", "haiku", "--max-budget-usd", MAX_USD, "--setting-sources", "project", "--no-session-persistence",
         "--settings", json.dumps(settings), "--strict-mcp-config", "--allowedTools", "REPL", "Read", "--output-format", "stream-json", "--verbose"],
        cwd=folder, env=env, stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=300)
    lines = [json.loads(line) for line in done.stdout.splitlines() if line.startswith("{")]
    events = [json.loads(line) for line in log.read_text().splitlines()] if log.exists() else []
    result = next((str(e.get("result")) for e in reversed(lines) if e.get("type") == "result"), "")
    return pick_script(events, tail(done.stderr or result or done.stdout)), cost_of(lines)


def session(top):
    """Run the session. Returns (events, what the mod saw as [(kind, value)], version, cost)."""
    repo, log, mod = f"{top}/repo", f"{top}/events.jsonl", f"{top}/mod"
    for folder in (repo, f"{top}/seen", f"{mod}/hooks", f"{mod}/.claude-plugin"):
        os.makedirs(folder)
    Path(f"{mod}/.claude-plugin/plugin.json").write_text('{"name": "tap", "version": "0.0.1", "description": "records what a mod gets"}')
    Path(f"{mod}/hooks/hooks.json").write_text('{"modules": ["./register.ts"]}')
    Path(f"{mod}/hooks/register.ts").write_text(TAP_MOD.replace("OUT", f"{top}/seen"))
    Path(f"{top}/tap.py").write_text(TAP)
    env = child_env(top)
    subprocess.run(["git", "init", "-q", "-b", "main", repo], env=env, check=True)
    for name, text in {"lines.txt": "one\ntwo\n\nfour\nfive\n", "empty.txt": "", "doc.md": '# T\n\n{"ok": false, "error": "no such user"}\n',
                       "wide.txt": f"1\n{'y' * 30000}\n3\n4\n", "big.json": json.dumps(list(range(3000)), indent=1),
                       "n300.txt": "".join(f"{n}\n" for n in range(1, 301)), "n3000.txt": "".join(f"{n}\n" for n in range(1, 3001))}.items():
        Path(f"{repo}/{name}").write_text(text)
    tap = {"hooks": [{"type": "command", "command": f"{sys.executable} -I {top}/tap.py {log}"}]}
    done = subprocess.run(
        ["claude", "-p", PROMPT, "--model", "haiku", "--max-budget-usd", MAX_USD, "--setting-sources", "project", "--no-session-persistence",
         "--plugin-dir", mod, "--settings", json.dumps({"hooks": {event: [tap] for event in sorted({c[0] for c in CASES.values()})}}),
         "--mcp-config", json.dumps({"mcpServers": {"codescout": {"command": "codescout", "args": ["start"]}}}), "--strict-mcp-config",
         "--allowedTools", "Bash", "Read", "Edit", "Write", "Agent", "mcp__codescout", "--output-format", "stream-json", "--verbose"],
        cwd=repo, env=env, stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=600)
    lines = [json.loads(line) for line in done.stdout.splitlines() if line.startswith("{")]
    version = next((e["claude_code_version"] for e in lines if e.get("claude_code_version")), "")
    if not version or not os.path.exists(log):
        raise Incomplete(f"claude did not run: {tail(done.stderr or done.stdout)}")
    seen = [(p.name.split("-")[1], json.loads(p.read_text())) for p in sorted(Path(f"{top}/seen").iterdir())]
    return [json.loads(line) for line in Path(log).read_text().splitlines()], seen, version, cost_of(lines)


def from_claude_code(top):
    """(the recordings, what _recorded.json says of the host, a line for the person)."""
    script_read, more = script_session(top)  # first: it costs a cent and finds out that a profile cannot run it
    events, seen, version, cost = session(top)
    picked = pick(events)
    new = {name: clean(e, top, events) for name, e in {**picked, **pick_mod(picked, seen)}.items()}
    return {**new, SCRIPT_CASE: clean(script_read, top)}, {"claude_code": version}, f"Claude Code {version}, {cost + more:.3f} USD"


def from_codex(top):
    if not (version := installed_version("codex")):
        raise Incomplete("no `codex` was found")
    events, tables = codex.session(top)
    new = {name: clean(e, top, events) for name, e in pick(events, codex.CASES).items()}
    return {**new, **tables}, {"codex": version, "model": codex.MODEL}, f"Codex {version} with {codex.MODEL}"


def record(host, folder, cases, registries=None):
    top = os.path.realpath(tempfile.mkdtemp(prefix="hook-payloads-"))
    try:
        cargo = Path(top, "bin", "cargo")
        cargo.parent.mkdir()
        cargo.write_text(FAKE_CARGO)
        cargo.chmod(0o755)
        new, made, line = host(top)
    except (Incomplete, Leak, OSError, subprocess.SubprocessError) as e:
        print(f"NOT RECORDED, nothing was written: {e}", file=sys.stderr)
        return 2
    finally:
        shutil.rmtree(top, ignore_errors=True)
    changes = compare(load(folder), new)
    folder.mkdir(parents=True, exist_ok=True)
    for path in folder.glob("*.json"):
        path.unlink()
    for name, payload in {**new, "_recorded": {**made, "recorded": date.today().isoformat()}}.items():
        (folder / f"{name}.json").write_text(json.dumps(payload, indent=1, ensure_ascii=False) + "\n")
    if host is from_claude_code and "HOOK_PAYLOADS_DIR" not in os.environ:  # the mod's own tests cannot read JSON
        subprocess.run(["node", ROOT / "scripts" / "gen-companion-mod-fixtures.mjs"], check=True, stdout=subprocess.DEVNULL)
    print(f"recorded {len(new)} payloads of {line}, in {folder}")
    for line in changes:
        print(f"  {line}")
        lost = re.match(r"([\w-]+): (\w+).* (?:is gone|is .*, was .*)$", line)
        if lost and lost[1] in cases and lost[1] in new:
            for file, field, on in hook_fields(registries):
                if field == lost[2] and cases[lost[1]][0] in on:
                    print(f"      read by {file}")
    return 1 if changes else 0


def main(argv):
    if argv == ["--check"]:
        if line := check(date.today()):
            print(line)
        return 0
    if argv == ["--codex"]:
        return record(from_codex, CODEX_RECORDINGS, codex.CASES, codex.registries())
    if argv:
        print(__doc__, file=sys.stderr)
        return 2
    return record(from_claude_code, RECORDINGS, CASES)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
