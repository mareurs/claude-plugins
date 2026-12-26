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
    answer = {"type": "test", "exit_code": 101, "stdout": "test result: FAILED. 2 passed; 3 failed; 0 ignored", "output_id": "@cmd_1"}
    event = pytest_run("mcp-buffered", command="cargo test", tool_response=[{"type": "text", "text": json.dumps(answer)}])
    signals = signals_after(tmp_path, event)
    assert derive_mood(signals, 1010, 12) == ("stuck", "debugging-yeti")
    assert signals["recent_errors"][0]["error"].startswith("Exit code 101")


@pytest.mark.parametrize("name, outcome", [("mcp-buffered", "ok"), ("mcp-refused", "error")])
def test_the_codescout_log_holds_the_outcome(tmp_path, name, outcome):
    event = payload(name)
    signals_after(tmp_path, event)
    log = (tmp_path / ".buddy" / event["session_id"] / "cs_tool_log.jsonl").read_text()
    assert json.loads(log)["outcome"] == outcome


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
