"""scripts/record-hook-payloads.py, and the hooks against what it recorded (tests/fixtures/claude-code-payloads)."""
import importlib.util
import json
import os
import subprocess
import sys
from datetime import date
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "record-hook-payloads.py"
spec = importlib.util.spec_from_file_location("record_hook_payloads", SCRIPT)
rec = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rec)

TOP = "/tmp/top"


def event(name, tool=None, tool_input=None, **more):
    base = {"session_id": "5f0c", "transcript_path": "/x/y.jsonl", "cwd": f"{TOP}/repo", "hook_event_name": name}
    if tool:
        base.update(tool_name=tool, tool_input=tool_input or {})
    return {**base, **more}


def shell(command, **more):
    return event("PostToolUse", "mcp__codescout__run_command", {"command": command}, tool_response=[{"type": "text", "text": "{}"}], **more)


def full_run():
    return [
        event("SessionStart", source="startup"),
        event("UserPromptSubmit", prompt="p"),
        event("PreToolUse", "Bash", {"command": "echo '== 4 passed in 0.10s =='"}),
        event("PostToolUse", "Bash", {"command": "echo '== 4 passed in 0.10s =='"}, tool_response={"stdout": "x", "stderr": ""}),
        event("PostToolUseFailure", "Bash", {"command": "echo '== 1 failed, 3 passed in 0.10s =='; exit 1"}, error="Exit code 1"),
        event("PreToolUse", "Write", {"file_path": "note.txt"}),
        event("PostToolUse", "Write", {"file_path": "note.txt"}, tool_response={}),
        event("PreToolUse", "mcp__codescout__run_command", {"command": "seq 1 4000"}),
        shell("seq 1 4000"),
        shell("cargo test"),
        shell("sleep 1", tool_use_id="job"),
        event("PostToolUse", "mcp__codescout__read_file", {"path": "missing.txt"}, tool_response=[{"type": "text", "text": "{}"}]),
        event("SubagentStart", agent_id="a1", agent_type="general-purpose"),
        event("PostToolUse", "Bash", {"command": "echo from-the-subagent"}, tool_response={"stdout": ""}, agent_id="a1"),
        event("SubagentStop", agent_id="a1"),
        event("Stop"),
        event("SessionEnd", reason="other"),
    ]


def test_each_case_is_picked_from_a_run():
    same_by_a_subagent = {**full_run()[3], "agent_id": "a1"}
    got = rec.pick([same_by_a_subagent, *full_run()])
    assert set(got) == set(rec.CASES)
    assert got["mcp-job-start"]["tool_use_id"] == "job"
    assert "agent_id" not in got["bash-pass"] and got["subagent-bash"]["agent_id"] == "a1"


def test_a_missing_case_is_named():
    with pytest.raises(rec.Incomplete, match="bash-fail"):
        rec.pick([e for e in full_run() if e["hook_event_name"] != "PostToolUseFailure"])


def test_a_recording_holds_nothing_of_the_machine():
    raw = event("PostToolUse", "Bash", {"command": "x"}, tool_use_id="toolu_9", prompt_id="c0ea", agent_id="abc123", duration_ms=77,
                tool_response={"stdout": f"in {TOP}/repo and {TOP}/state/job of 5f0c, @bg_12ab34cd \"/tmp/codescout-bg/77-d7ca-bg_b45b.json\""})
    got = rec.clean(raw, TOP)
    assert got["session_id"] == rec.IDS["session_id"] and got["agent_id"] == rec.IDS["agent_id"] and got["duration_ms"] == 1
    assert rec.clean(event("Stop", files={f"{TOP}/repo/a": 1}), TOP)["files"] == {"/probe/repo/a": 1}
    assert got["cwd"] == "/probe/repo" and got["transcript_path"] == "/probe/transcript.jsonl"
    assert got["tool_response"]["stdout"] == f"in /probe/repo and /probe/state/job of {rec.IDS['session_id']}, @bg_00000000 \"/probe/codescout-bg/job.json\""


@pytest.mark.parametrize("text", [f"{Path.home()}/x", "mail someone@example.com", "/var/folders/zz/T/x", {"/private/x": 1}])
def test_a_text_of_the_machine_is_refused(text):
    with pytest.raises(rec.Leak):
        rec.clean(event("Stop", last_assistant_message=text), TOP)


@pytest.mark.parametrize("text", ["hello Zoltan", "zoltan_work", "my_zoltan", "on tower-7."])
def test_the_user_and_the_host_are_refused(monkeypatch, text):
    monkeypatch.setattr(rec.getpass, "getuser", lambda: "zoltan")
    monkeypatch.setattr(rec.socket, "gethostname", lambda: "tower-7")
    rec.clean(event("Stop", last_assistant_message="zoltans"), TOP)
    with pytest.raises(rec.Leak):
        rec.clean(event("Stop", last_assistant_message=text), TOP)


def test_the_comparison_names_what_is_gone_changed_and_new():
    old = {"a": {"x": {"stdout": "s", "n": 1}, "tool_input": {"command": "c"}}, "b": {"k": 1}}
    new = {"a": {"x": [{"text": "s"}], "tool_input": {}}, "c": {}}
    assert rec.compare(old, new) == ["a: x is array, was object", "a: x.n is gone", "a: x.stdout is gone", "a: x[] is new", "a: x[].text is new",
                                     "b: the case is gone", "c: the case is new"]
    assert rec.compare(old, old) == []


def old_recordings(folder):
    folder.mkdir(exist_ok=True)
    (folder / "_recorded.json").write_text(json.dumps({"claude_code": "2.1.1", "recorded": "2026-01-01"}))


def test_the_notice(tmp_path, monkeypatch):
    monkeypatch.setattr(rec, "RECORDINGS", tmp_path)
    old_recordings(tmp_path)
    asked = []
    monkeypatch.setattr(rec, "installed_version", lambda: asked.append(1) or "2.1.2")
    assert rec.check(date(2026, 1, 14)) == "" and not asked
    line = rec.check(date(2026, 1, 15))
    assert "2.1.1" in line and "2.1.2" in line and "scripts/record-hook-payloads.py" in line and "\n" not in line
    for version in ("2.1.1", ""):
        monkeypatch.setattr(rec, "installed_version", lambda: version)
        assert rec.check(date(2026, 6, 1)) == ""
    monkeypatch.setattr(rec, "installed_version", lambda: "2.1.2")
    (tmp_path / "_recorded.json").write_text("not json")
    assert rec.check(date(2026, 6, 1)) == ""


def run_with_fake_claude(tmp_path, body, *args):
    fake = tmp_path / "bin" / "claude"
    fake.parent.mkdir()
    fake.write_text(f"#!{sys.executable}\n{body}")
    fake.chmod(0o755)
    env = {**os.environ, "PATH": f"{fake.parent}:{os.environ['PATH']}", "HOOK_PAYLOADS_DIR": str(tmp_path / "out"),
           "CLAUDE_CODE_SESSION_ID": "of the caller", "CODESCOUT_SESSION": "of the caller"}
    return subprocess.run([sys.executable, str(SCRIPT), *args], env=env, capture_output=True, text=True)


FAKE_RUN = """
import json, os, sys
args = " ".join(sys.argv)
for flag in ("--max-budget-usd 0.25", "--model haiku", "--setting-sources project", "--strict-mcp-config"):
    assert flag in args, flag
assert not [k for k in os.environ if k.startswith(("CLAUDE_CODE", "CODESCOUT_")) and k != "CODESCOUT_RESIDENT_ROOT"]
settings = json.loads(sys.argv[sys.argv.index("--settings") + 1])
log = settings["hooks"]["Stop"][0]["hooks"][0]["command"].split()[-1]
open(log, "w").write("".join(json.dumps({**e, "cwd": os.getcwd()}) + "\\n" for e in %r))
print(json.dumps({"type": "system", "subtype": "init", "claude_code_version": "9.9.9"}))
print(json.dumps({"type": "result", "subtype": "success", "total_cost_usd": 0.05}))
"""


def test_a_run_that_skips_a_step_writes_nothing(tmp_path):
    out = tmp_path / "out"
    out.mkdir()
    (out / "bash-pass.json").write_text("{}")
    r = run_with_fake_claude(tmp_path, FAKE_RUN % full_run()[:4])
    assert r.returncode == 2 and "bash-fail" in r.stderr
    assert [p.name for p in out.iterdir()] == ["bash-pass.json"] and (out / "bash-pass.json").read_text() == "{}"


def test_a_full_run_writes_every_case_and_reports_the_changes(tmp_path):
    out = tmp_path / "out"
    out.mkdir()
    (out / "stop.json").write_text(json.dumps({"agent_id": "x"}))
    (out / "a-case-of-the-past.json").write_text("{}")
    r = run_with_fake_claude(tmp_path, FAKE_RUN % full_run())
    assert r.returncode == 1, r.stderr
    assert {p.stem for p in out.iterdir()} == {*rec.CASES, "_recorded"}
    assert json.loads((out / "_recorded.json").read_text())["claude_code"] == "9.9.9"
    assert "a-case-of-the-past: the case is gone" in r.stdout
    lines = r.stdout.split("stop: agent_id is gone\n")[1].splitlines()  # and the hooks on Stop that read it
    assert lines[:2] == ["      read by codescout-companion/hooks/wake-vs-agent-stop.mjs", "      read by session-bridge/mcp-server/src/hook.rs"]
    assert "read by" not in lines[2]


@pytest.mark.parametrize("body, said", [
    ("print('9.9.9 (Claude Code)')", "installed is 9.9.9:"),
    ("print('no version here')", ""),
    ("import sys; sys.stdout.buffer.write(bytes([255, 254]))", ""),
    ("raise SystemExit(3)", ""),
], ids=["another-version", "no-version", "not-text", "fails"])
def test_the_check_from_the_shell(tmp_path, body, said):
    old_recordings(tmp_path / "out")
    r = run_with_fake_claude(tmp_path, body, "--check")
    assert (r.returncode, r.stderr) == (0, "")
    assert said in r.stdout if said else r.stdout == ""


def test_the_check_without_claude(monkeypatch):
    monkeypatch.setenv("PATH", "/no/such/folder")
    assert rec.installed_version() == ""


# (file, field): why a hook reads a field that Claude Code does not send. An entry that no hook reads is a finding.
NOT_SENT = {
    ("buddy/scripts/hook_entry.py", "timestamp"): "buddy adds it",
    ("buddy/scripts/hook_helpers.py", "timestamp"): "buddy adds it",
    ("buddy/scripts/skill_ledger.py", "timestamp"): "buddy adds it",
    ("buddy/scripts/hook_helpers.py", "tool_output"): "the OpenCode adapter sends it",
    ("buddy/scripts/hook_helpers.py", "tool_error"): "the OpenCode adapter sends it",
    ("codescout-companion/hooks/wake-on-job-end.mjs", "tool_result"): "VS Code and Copilot",
    ("codescout-companion/hooks/wake-on-job-end.mjs", "toolResult"): "VS Code and Copilot",
    ("codescout-companion/hooks/wake-missed-jobs.mjs", "agent_id"): "a net: only from inside a subagent, and such an event is not recorded",
    ("codescout-companion/hooks/wake-vs-agent-stop.mjs", "agent_id"): "a net: only from inside a subagent, and such an event is not recorded",
}
NOT_RECORDED = {"PreCompact"}


def unsent(recordings):
    """{(file, field)} a hook reads and no recording of an event it is registered for holds."""
    sent = {}
    for name, payload in recordings.items():
        sent.setdefault(rec.CASES[name][0], set()).update(payload)
    return {(file, field) for file, field, events in rec.hook_fields()
            if events - NOT_RECORDED and not any(field in sent.get(e, ()) for e in events)}


def test_every_field_a_hook_reads_is_in_a_recording():
    assert unsent(rec.load()) == set(NOT_SENT)


def test_a_field_that_claude_code_stops_sending_is_named_with_its_hook():
    without = {name: {k: v for k, v in p.items() if k != "tool_response"} for name, p in rec.load().items()}
    assert unsent(without) - set(NOT_SENT) == {("buddy/scripts/hook_helpers.py", "tool_response"),
                                               ("codescout-companion/hooks/wake-on-job-end.mjs", "tool_response")}


def test_a_field_read_in_a_lib_is_seen():
    without = {name: {k: v for k, v in p.items() if k != "agent_id" or not name.startswith("subagent-st")} for name, p in rec.load().items()}
    assert unsent(without) - set(NOT_SENT) == {("codescout-companion/hooks/agent-guide-restore.mjs", "agent_id"),
                                               ("codescout-companion/hooks/agent-guide-snapshot.mjs", "agent_id")}


def test_each_way_to_read_a_field_is_seen(tmp_path, monkeypatch):
    hooks = tmp_path / "p" / "hooks"
    hooks.mkdir(parents=True)
    (hooks / "hooks.json").write_text(json.dumps({"hooks": {"Stop": [{"hooks": [{"command": "node ${CLAUDE_PLUGIN_ROOT}/hooks/a.mjs"}]}]}}))
    (hooks / "a.mjs").write_text("input.one; input?.two; input['three']; input?.[\"four\"]; const { five, six: s, seven = 1 } = input;")
    monkeypatch.setattr(rec, "ROOT", tmp_path)
    assert [field for _, field, _ in rec.hook_fields()] == sorted(["one", "two", "three", "four", "five", "six", "seven"])


def test_every_event_a_hook_is_registered_for_is_recorded():
    registered = {e for _, _, events in rec.hook_fields() for e in events}
    assert registered - {case[0] for case in rec.CASES.values()} == NOT_RECORDED


# A registered command that is no hook file: who answers for the fields it reads.
OTHER_COMMANDS = {
    ("buddy", "run.mjs"): "hook_fields reads buddy/scripts",
    ("session-bridge", "run.sh"): "hook_fields reads mcp-server/src/hook.rs",
    ("statusline", "session-start.sh"): "it reads nothing of its input",
}


def test_every_registered_command_is_read():
    """A hook in another language, or one that names its payload otherwise than `input`, would pass the test above unread."""
    files = {file for file, _, _ in rec.hook_fields()}
    assert {"buddy/scripts/hook_helpers.py", "session-bridge/mcp-server/src/hook.rs"} <= files
    unread = set()
    for registry in rec.ROOT.glob("*/hooks/hooks.json"):
        plugin = registry.parents[1].name
        for groups in json.loads(registry.read_text()).get("hooks", {}).values():
            for command in (h["command"] for g in groups for h in g["hooks"]):
                script = rec.re.search(r"/hooks/([\w.-]+)", command)[1]
                if f"{plugin}/hooks/{script}" not in files:
                    unread.add((plugin, script))
    assert unread == set(OTHER_COMMANDS)


def test_the_recordings_are_whole_and_clean():
    recordings = rec.load()
    assert set(recordings) == set(rec.CASES)
    assert not rec.re.findall(rf"{rec.MACHINE_PATH}|[\w.+-]+@[\w-]+\.\w+", json.dumps(recordings))
