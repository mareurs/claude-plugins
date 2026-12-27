"""What Codex sends to a hook, matches and accepts: the Codex part of record-hook-payloads.py.

`codex exec` runs against a scripted model on 127.0.0.1, in a throwaway HOME and CODEX_HOME: no login, no cost, about 20 seconds.
The model has one tool, `exec`, which runs JavaScript: shell, apply_patch and MCP calls are made inside it, and each sends its own hook events.

`matches`: for each matcher that a plugin of ours registers for Codex, the tools for which Codex ran a hook with it.
`accepts`: for each output form (`form`) of our Codex hooks, whether Codex did what it asks. Read from what the model got next, or, for a form
that hands the model nothing, from the status that Codex printed for the hook.

Not seen here: OpenAI's service answers with the `message` of spawn_agent as ciphertext, and a hook gets that; the scripted model sends plain text.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODEL = "gpt-6.3-astra"  # the tools that Codex offers depend on the model: this is the operator's default
SHELL = "mcp__codescout__run_command"
SPAWN = "collaborationspawn_agent"
# as CASES of record-hook-payloads.py
CASES = {
    "session-start": ("SessionStart", None, "", False),
    "user-prompt-submit": ("UserPromptSubmit", None, "", False),
    "pre-bash": ("PreToolUse", "Bash", "4 passed", False),
    "pre-patch": ("PreToolUse", "apply_patch", "Update File", False),
    "pre-mcp": ("PreToolUse", SHELL, "seq 1", False),
    "pre-mcp-edit": ("PreToolUse", "mcp__codescout__edit_file", "", False),
    "pre-spawn": ("PreToolUse", SPAWN, "", False),
    "bash-pass": ("PostToolUse", "Bash", "4 passed", False),
    "bash-fail": ("PostToolUse", "Bash", "1 failed", False),
    "bash-no-match": ("PostToolUse", "Bash", "no such phrase", False),
    "patch": ("PostToolUse", "apply_patch", "Update File", False),
    "mcp-buffered": ("PostToolUse", SHELL, "seq 1", False),
    "mcp-test-fail": ("PostToolUse", SHELL, "cargo test", False),
    "mcp-job-start": ("PostToolUse", SHELL, "sleep 1", False),
    "mcp-refused": ("PostToolUse", "mcp__codescout__read_file", "", False),
    "mcp-workspace": ("PostToolUse", "mcp__codescout__workspace", "", False),
    "spawn": ("PostToolUse", SPAWN, "", False),
    "subagent-start": ("SubagentStart", None, "", True),
    "subagent-bash": ("PostToolUse", "Bash", "from-the-subagent", True),
    "subagent-pre-mcp-edit": ("PreToolUse", "mcp__codescout__edit_file", "", True),
    "subagent-stop": ("SubagentStop", None, "", True),
    "pre-compact": ("PreCompact", None, "", False),
    "session-start-compact": ("SessionStart", None, '"source": "compact"', False),
    "stop": ("Stop", None, "", False),
    "session-end": ("SessionEnd", None, "", False),
}
EVENTS = ("SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "SubagentStart", "SubagentStop", "PreCompact", "Stop", "SessionEnd")
TAP = "import sys\nraw = sys.stdin.read()\nwith open(sys.argv[1], 'a') as f:\n    f.write(raw.strip() + '\\n')\n"
MATCH_TAP = """import json, sys
tool = json.load(sys.stdin)["tool_name"]
with open(sys.argv[1], "a") as f:
    f.write(json.dumps([sys.argv[2], tool]) + "\\n")
"""
# Prints the first reply for this event whose text the payload holds.
REPLY = """import json, sys
raw = sys.stdin.read()
event = json.loads(raw)["hook_event_name"]
for on, text, said in json.load(open(sys.argv[1])):
    if on == event and text in raw:
        print(said if isinstance(said, str) else json.dumps(said))
        break
"""


def js(call):
    return {"type": "custom_tool_call", "namespace": "functions", "name": "exec", "input": f"text(JSON.stringify(await tools.{call}))"}


def bash(command):
    return js(f"exec_command({json.dumps({'cmd': command})})")


def patch(*lines):
    return js(f"apply_patch({json.dumps(chr(10).join(['*** Begin Patch', *lines, '*** End Patch']))})")


def mcp(tool, **args):
    return js(f"mcp__codescout__{tool}({json.dumps(args)})")


def agents(tool, **args):
    return {"type": "function_call", "namespace": "collaboration", "name": tool, "arguments": json.dumps(args)}


def message(text):
    return {"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": text}]}


SPAWN_AND_WAIT = [agents("spawn_agent", task_name="probe", message="Work in /probe-other/repo on the task.", fork_turns="none"),
                  agents("wait_agent", timeout_ms=15000)]
COMPACT_AT = 100000  # tokens
CALLS = [
    bash("echo '== 4 passed in 0.10s =='"),
    bash("echo '== 1 failed, 3 passed in 0.10s =='; exit 1"),
    bash("grep 'no such phrase' lines.txt"),
    patch("*** Add File: note.txt", "+hello"),
    patch("*** Update File: note.txt", "@@", "-hello", "+bye"),
    mcp("run_command", command="seq 1 4000"),
    mcp("run_command", command="cargo test"),
    mcp("run_command", command="sleep 1", run_in_background=True),
    mcp("read_file", path="missing.txt"),
    mcp("edit_file", path="note.txt", old_string="bye", new_string="hello again"),
    mcp("workspace", action="activate", path="REPO"),
    *SPAWN_AND_WAIT,
    {**bash("echo full"), "tokens": COMPACT_AT},  # the next request is the compaction
    message("a summary"),
]
SUBAGENT_CALLS = [bash("echo from-the-subagent"), mcp("edit_file", path="lines.txt", old_string="one", new_string="1")]


def forms():
    """[(event, tool kind or "", output)]: what our hooks print in Codex. A marker LANDED is made unique for each."""
    def of(event, **fields):
        return {"hookSpecificOutput": {"hookEventName": event, **fields}}

    deny = {"permissionDecision": "deny", "permissionDecisionReason": "LANDED"}
    rewrite = {"updatedInput": {"command": "echo LANDED"}}
    context = {"additionalContext": "LANDED"}
    got = [("PreToolUse", tool, of("PreToolUse", **fields)) for tool in ("Bash", "apply_patch", "mcp") for fields in (deny, context)]
    got += [("PreToolUse", "mcp", of("PreToolUse", **fields)) for fields in (
        {**deny, **context}, {**deny, **rewrite}, {**deny, **context, **rewrite}, rewrite, {**rewrite, "permissionDecision": "allow"},
        {**rewrite, **context, "permissionDecision": "allow"})]
    got.append(("PreToolUse", SPAWN, of("PreToolUse", permissionDecision="allow", updatedInput={
        "task_name": "probe", "message": "LANDED", "fork_turns": "none"})))
    got += [("PostToolUse", tool, of("PostToolUse", **context)) for tool in ("Bash", "apply_patch", "mcp", SPAWN)]
    got += [(event, "", of(event, **context)) for event in ("SessionStart", "UserPromptSubmit", "SubagentStart")]
    got += [(event, "mcp" if event == "PostToolUse" else "", {**of(event, **context), "systemMessage": "x"})  # session-bridge
            for event in ("SessionStart", "UserPromptSubmit", "PostToolUse")]
    got += [("SessionStart", "", "LANDED"), ("UserPromptSubmit", "", "LANDED")]
    got += [("Stop", "", said) for said in (
        {"decision": "block", "reason": "LANDED"}, {"continue": True}, {"continue": True, "reason": "x"},
        {"continue": True, "reason_to_continue": "x"}, {"continue": True, "systemMessage": "x"}, {"continue": False, "reason": "x"})]
    return got


def tool_kind(tool):
    return "mcp" if str(tool or "").startswith("mcp__") else tool or ""


def form(event, tool, output):
    """An output of a hook without its texts, such as `PreToolUse mcp permissionDecision=allow updatedInput`. `tool` is a kind or a name."""
    if isinstance(output, str):
        fields = {"text": output}
    else:
        fields = {**output, **output.get("hookSpecificOutput", {})}
    said = [f"{k}={str(v).lower()}" if k in ("continue", "decision", "permissionDecision") else k
            for k, v in sorted(fields.items()) if k not in ("hookSpecificOutput", "hookEventName")]
    return " ".join(filter(None, [event, tool_kind(tool), *said]))


def registries(root=ROOT):
    """The hook files that Codex loads: `hooks` of .codex-plugin/plugin.json, else hooks/hooks.json, for each plugin released to Codex."""
    got = []
    for plugin in json.loads((root / "scripts" / "harness-targets.json").read_text())["codex"]:
        manifest = root / plugin / ".codex-plugin" / "plugin.json"
        named = json.loads(manifest.read_text()).get("hooks") if manifest.exists() else None
        file = root / plugin / (named or "hooks/hooks.json")
        if file.exists():
            got.append(file.resolve())
    return got


def registered_matchers(files=None):
    """{"<event> <matcher>"} of the tool hooks that our plugins register for Codex."""
    return {f"{event} {group['matcher']}" for file in files or registries() for event, groups in json.loads(file.read_text())["hooks"].items()
            for group in groups if group.get("matcher")}


class Model:
    """The scripted model: answers each request of the session, and of a subagent, with the next item of its script, then with `done`."""

    def __init__(self, script, subagent):
        self.steps = {"session": iter(script), "subagent": iter(subagent)}
        self.requests, self.count = [], 0
        model = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_):
                pass

            def answer(self, kind, body):
                self.send_response(200)
                self.send_header("content-type", kind)
                self.end_headers()
                self.wfile.write(body.encode())

            def do_GET(self):
                self.answer("application/json", '{"data": [], "models": []}')

            def do_POST(self):
                self.answer("text/event-stream", model.reply(json.loads(self.rfile.read(int(self.headers["content-length"])))))

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def reply(self, request):
        self.requests.append(json.dumps(request.get("input", [])))
        by_subagent = any(i.get("type") == "agent_message" and i.get("recipient") != "/root" for i in request.get("input", []))
        self.count += 1
        item = {"id": f"it_{self.count}", **next(self.steps["subagent" if by_subagent else "session"], message("done"))}
        tokens = item.pop("tokens", 2)
        if item["type"] != "message":
            item["call_id"] = f"call_{self.count}"
        response = {"id": f"r{self.count}"}
        usage = {"input_tokens": tokens - 1, "output_tokens": 1, "total_tokens": tokens, "input_tokens_details": None, "output_tokens_details": None}
        return "".join(f"event: {e['type']}\ndata: {json.dumps(e)}\n\n" for e in (
            {"type": "response.created", "response": response},
            {"type": "response.output_item.done", "output_index": 0, "item": item},
            {"type": "response.completed", "response": {**response, "usage": usage}}))


def codex_exec(top, hooks, script, subagent=()):
    """One `codex exec` in a new home below `top`, with these hooks. Returns (requests, what Codex printed)."""
    home, codex_home, repo = f"{top}/home", f"{top}/codex", f"{top}/repo"
    for folder in (home, codex_home, repo):
        shutil.rmtree(folder, ignore_errors=True)
        os.makedirs(folder)
    model = Model(script, subagent)
    Path(codex_home, "hooks.json").write_text(json.dumps({"hooks": hooks}))
    Path(codex_home, "config.toml").write_text(f"""model = "{MODEL}"
model_provider = "scripted"
model_auto_compact_token_limit = {COMPACT_AT - 1}
approval_policy = "never"
sandbox_mode = "workspace-write"
check_for_update_on_startup = false
[analytics]
enabled = false
[model_providers.scripted]
name = "scripted"
base_url = "http://127.0.0.1:{model.server.server_port}/v1"
wire_api = "responses"
[mcp_servers.codescout]
command = {json.dumps(shutil.which("codescout") or "codescout")}
args = ["start"]
default_tools_approval_mode = "approve"
""")
    env = {"HOME": home, "CODEX_HOME": codex_home, "PATH": f"{top}/bin:{os.environ['PATH']}", "LANG": "C.UTF-8", "XDG_STATE_HOME": f"{home}/state",
           "XDG_CACHE_HOME": f"{home}/cache", "XDG_CONFIG_HOME": f"{home}/config", "CODESCOUT_RESIDENT_ROOT": f"{home}/resident"}
    subprocess.run(["git", "init", "-q", "-b", "main", repo], env=env, check=True)
    Path(repo, "lines.txt").write_text("one\ntwo\n")
    try:
        done = subprocess.run(["codex", "exec", "--dangerously-bypass-hook-trust", "hello"], cwd=repo, env=env, stdin=subprocess.DEVNULL,
                              capture_output=True, text=True, timeout=120)
    finally:
        model.server.shutdown()
    return model.requests, done.stdout + done.stderr


def hook(script, *args):
    return {"hooks": [{"type": "command", "command": " ".join([sys.executable, "-I", str(script), *(f"'{a}'" for a in args)])}]}


def record_calls(top):
    """(the events of a run of CALLS, {"<event> <matcher>": [tools]})."""
    log, matched = Path(top, "events.jsonl"), Path(top, "matched.jsonl")
    Path(top, "tap.py").write_text(TAP)
    Path(top, "match.py").write_text(MATCH_TAP)
    hooks = {event: [hook(f"{top}/tap.py", log)] for event in EVENTS}
    for name in sorted(registered_matchers()):
        event, matcher = name.split(" ", 1)
        hooks[event].append({"matcher": matcher, **hook(f"{top}/match.py", matched, name)})
    script = json.loads(json.dumps(CALLS).replace("REPO", f"{top}/repo"))
    _, said = codex_exec(top, hooks, script, SUBAGENT_CALLS)
    if not log.exists():
        raise OSError(f"codex did not run: {said[-400:]}")
    ran = {name: set() for name in registered_matchers()}
    for line in matched.read_text().splitlines() if matched.exists() else ():
        name, tool = json.loads(line)
        ran[name].add(tool)
    return [json.loads(line) for line in log.read_text().splitlines()], {name: sorted(tools) for name, tools in sorted(ran.items())}


def call_for(tool, text):
    """The steps that make one call of this kind, with `text` in its input."""
    return {"Bash": [bash(f"echo {text}")], "apply_patch": [patch(f"*** Add File: {text}.txt", "+x")], "mcp": [mcp("run_command", command=f"echo {text}")],
            SPAWN: [agents("spawn_agent", task_name=text.replace("-", "_"), message=text, fork_turns="none"), SPAWN_AND_WAIT[1]]}[tool]


def record_accepts(top):
    """{form: did Codex do what it asks}. The forms of a tool call share one run; an event that comes once has one form in each run."""
    Path(top, "reply.py").write_text(REPLY)
    runs = [[]]
    for n, (event, tool, output) in enumerate(forms()):
        said = json.loads(json.dumps(output).replace("LANDED", f"landed-{n}-"))
        text = f"form-{n}-" if tool else '"stop_hook_active":false' if event == "Stop" else ""  # a Stop that always blocks never ends
        entry = (event, tool, text, said, f"landed-{n}-" if said != output else "")
        run = runs[0] if tool else next((r for r in runs if all(e[0] != event for e in r)), None)
        if run is None:
            runs.append(run := [])
        run.append(entry)
    got = {}
    for run in runs:
        Path(top, "replies.json").write_text(json.dumps([entry[:1] + entry[2:4] for entry in run]))
        script = [step for _, tool, text, _, _ in run if tool for step in call_for(tool, text)]
        if any(event == "SubagentStart" for event, *_ in run) and not any(step.get("name") == "spawn_agent" for step in script):
            script += SPAWN_AND_WAIT
        requests, printed = codex_exec(top, {event: [hook(f"{top}/reply.py", f"{top}/replies.json")] for event in EVENTS}, script)
        for event, tool, _, said, mark in run:
            status = set(re.findall(rf"^hook: {event} (\w+)$", printed, re.MULTILINE))
            if mark:
                landed = any(mark in request for request in requests)
            else:
                landed = status == ({"Completed"} if said["continue"] else {"Stopped"})
            got[form(event, tool, said)] = landed
    return dict(sorted(got.items()))


def session(top):
    """Returns (events, {"matches", "accepts"})."""
    events, matches = record_calls(top)
    return events, {"matches": matches, "accepts": record_accepts(top)}
