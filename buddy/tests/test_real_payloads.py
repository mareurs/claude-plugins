"""The PostToolUse handler on payloads captured from Claude Code (fixtures/payloads), not on hand-written shapes."""
import json
from pathlib import Path

import pytest

from scripts.buddha import derive_mood
from scripts.hook_helpers import handle_post_tool_use, read_tool_result
from scripts.state import default_state, load_state, save_state

PAYLOADS = Path(__file__).parent / "fixtures" / "payloads"


def payload(name, ts=1000, **changes):
    return {**json.loads((PAYLOADS / f"{name}.json").read_text()), "timestamp": ts, **changes}


def signals_after(tmp_path, *events):
    (tmp_path / ".git").mkdir(exist_ok=True)  # the project ends here, also when the temporary folder lies inside one
    path = tmp_path / "state.json"
    save_state(path, default_state())
    for event in events:
        handle_post_tool_use({**event, "cwd": str(tmp_path)}, path=path)
    return load_state(path)["signals"]


def pytest_run(name, command="pytest", **changes):
    return payload(name, tool_input={"command": command}, **changes)


def test_a_green_test_run_is_recorded(tmp_path):
    assert signals_after(tmp_path, pytest_run("bash-pass"))["last_test_result"] == {"ts": 1000, "passed": 4, "failed": 0}


def test_a_failed_bash_call_is_a_test_result_and_an_error(tmp_path):
    signals = signals_after(tmp_path, pytest_run("bash-fail"))
    assert signals["last_test_result"] == {"ts": 1000, "passed": 3, "failed": 1}
    assert "1 failed" in signals["recent_errors"][0]["error"]


def test_green_after_red_is_victorious(tmp_path):
    signals = signals_after(tmp_path, pytest_run("bash-fail"), pytest_run("bash-pass", ts=1010))
    assert derive_mood(signals, 1020, 12) == ("victorious", None)


def test_a_test_run_through_codescout_counts_too(tmp_path):
    signals = signals_after(tmp_path, payload("mcp-test-fail"))
    assert signals["last_test_result"] == {"ts": 1000, "passed": 396, "failed": 4}
    assert derive_mood(signals, 1010, 12) == ("stuck", "debugging-yeti")
    assert signals["recent_errors"][0]["error"].startswith("Exit code 101")


@pytest.mark.parametrize("name, outcome", [("mcp-buffered", "ok"), ("mcp-refused", "error")])
def test_the_codescout_log_holds_the_outcome(tmp_path, name, outcome):
    event = payload(name)
    signals_after(tmp_path, event)
    log = (tmp_path / ".buddy" / event["session_id"] / "cs_tool_log.jsonl").read_text()
    assert json.loads(log)["outcome"] == outcome


def shell_answer(name="mcp__codescout__run_command", command="grep -c nothing a.txt", **answer):
    return payload("mcp-buffered", tool_name=name, tool_input={"command": command}, tool_response=[{"type": "text", "text": json.dumps(answer)}])


@pytest.mark.parametrize("event", [
    shell_answer(exit_code=1),
    shell_answer(exit_code=1, stdout="", stderr=""),
    payload("bash-fail", tool_input={"command": "grep x y"}, error="Exit code 1"),
    payload("bash-fail", error="Exit code 137\n[Request interrupted by user for tool use]", is_interrupt=True),
    shell_answer(name="mcp__codescout__read_file", exit_code=2, stdout="a report file"),
], ids=["codescout-no-match", "codescout-empty-streams", "bash-no-match", "interrupt", "a-file-with-the-key"])
def test_what_is_no_error(tmp_path, event):
    assert signals_after(tmp_path, event)["recent_errors"] == []


def test_a_failed_commit_is_no_commit(tmp_path):
    commit = {"command": "git commit -m x"}
    assert signals_after(tmp_path, payload("bash-fail", tool_input=commit))["last_commit_ts"] == 0
    assert signals_after(tmp_path, payload("bash-pass", tool_input=commit))["last_commit_ts"] == 1000


@pytest.mark.parametrize("output, passed, failed", [
    ("Test Suites: 1 failed, 1 total\nTests:       1 failed, 7 passed, 8 total\nSnapshots:   1 failed, 1 total", 7, 1),
    (" Test Files  1 failed (1)\n      Tests  2 failed | 3 passed (5)", 3, 2),
    ("test result: ok. 5 passed; 0 failed\ntest result: FAILED. 2 passed; 1 failed", 7, 1),
    ("== 1 failed, 3 passed in 0.10s ==", 3, 1),
])
def test_only_the_lines_that_count_tests_count(tmp_path, output, passed, failed):
    event = pytest_run("bash-pass", command="npm test", tool_response={"stdout": output, "stderr": ""})
    assert signals_after(tmp_path, event)["last_test_result"] == {"ts": 1000, "passed": passed, "failed": failed}


def test_a_hint_on_a_failed_call_names_the_event_it_ran_for(tmp_path, capsys, monkeypatch):
    monkeypatch.setattr("scripts.cs_heuristics.check", lambda *a, **k: "a hint")
    for name in ("bash-pass", "bash-fail", "mcp-buffered"):
        signals_after(tmp_path, payload(name))
        assert json.loads(capsys.readouterr().out)["hookSpecificOutput"]["hookEventName"] == payload(name)["hook_event_name"]


def test_a_skill_call_without_a_transcript_reaches_the_ledger(tmp_path):
    from scripts.skill_ledger import loaded_skills
    event = payload("bash-pass", tool_name="Skill", tool_input={"skill": "codescout-companion:reconnaissance"})
    signals_after(tmp_path, event)
    assert loaded_skills(tmp_path, event["session_id"]) == []  # the transcript scan records it
    del event["transcript_path"]
    signals_after(tmp_path, event)
    assert loaded_skills(tmp_path, event["session_id"]) == ["codescout-companion:reconnaissance"]


def test_codex_wraps_the_same_blocks_in_content():
    event = payload("mcp-refused")
    wrapped = {**event, "tool_response": {"content": event["tool_response"]}}
    assert read_tool_result(wrapped) == read_tool_result(event)
    assert "file not found" in read_tool_result(event)["error"]


@pytest.mark.parametrize("agent, active", [({}, "/other/b"), ({"agent_id": "a1"}, None)])
def test_an_activate_answer_is_text_and_a_subagent_moves_only_itself(tmp_path, agent, active):
    def activate(path, root):
        return payload("mcp-buffered", tool_name="mcp__codescout__workspace", tool_input={"action": "activate", "path": path},
                       tool_response=[{"type": "text", "text": f"activated x at {root} · moved: every caller\nindex: none"}])
    signals = signals_after(tmp_path, activate(".", "/home/a"), {**activate("/other/b", "/other/b"), **agent})
    assert signals["root_cwd"] == "/home/a"
    assert signals["cs_active_project"] == active
