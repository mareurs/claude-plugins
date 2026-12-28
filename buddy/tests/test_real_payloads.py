"""The PostToolUse handler on payloads recorded from Claude Code and Codex (scripts/record-hook-payloads.py), not on hand-written shapes."""
import json
from pathlib import Path

import pytest

from scripts.buddha import derive_mood
from scripts.hook_helpers import handle_post_tool_use, read_tool_result
from scripts.state import default_state, load_state, save_state

FIXTURES = Path(__file__).resolve().parents[2] / "tests" / "fixtures"
PAYLOADS = FIXTURES / "claude-code-payloads"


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


def test_the_hook_hands_the_model_nothing(tmp_path, capsys):
    calls = {
        "Edit": {"file_path": "a.py"},
        "mcp__codescout__edit_file": {"path": "a.py", "old_string": "def f():", "new_string": "def g():"},
        "Bash": {"command": "cat src/a.py"},
    }
    signals = signals_after(
        tmp_path, *({"tool_name": tool, "tool_input": given, "tool_response": {}, "timestamp": 1000} for tool, given in calls.items())
    )
    assert signals["tool_call_count"] == 3
    assert capsys.readouterr().out == ""


def test_a_skill_call_without_a_transcript_reaches_the_ledger(tmp_path):
    from scripts.skill_ledger import loaded_skills
    event = payload("bash-pass", tool_name="Skill", tool_input={"skill": "codescout-companion:reconnaissance"})
    signals_after(tmp_path, event)
    assert loaded_skills(tmp_path, event["session_id"]) == []  # the transcript scan records it
    del event["transcript_path"]
    signals_after(tmp_path, event)
    assert loaded_skills(tmp_path, event["session_id"]) == ["codescout-companion:reconnaissance"]


def codex(name, **changes):
    return {**json.loads((FIXTURES / "codex-payloads" / f"{name}.json").read_text()), "timestamp": 1000, **changes}


def test_a_refusal_of_codescout_is_an_error_in_both_hosts():
    assert "file not found" in read_tool_result(payload("mcp-refused"))["error"]
    assert "file not found" in read_tool_result(codex("mcp-refused"))["error"]


@pytest.mark.parametrize("event, passed, failed", [
    (codex("bash-pass", tool_input={"command": "pytest"}), 4, 0),
    (codex("bash-fail", tool_input={"command": "pytest"}), 3, 1),
    (codex("mcp-test-fail"), 396, 4),
], ids=["bash-pass", "bash-fail", "codescout"])
def test_a_test_run_in_codex_is_recorded(tmp_path, event, passed, failed):
    assert signals_after(tmp_path, event)["last_test_result"] == {"ts": 1000, "passed": passed, "failed": failed}


@pytest.mark.parametrize("command, printed, committed", [
    ("git commit -m x", "[main 1a2b3c4] x\n 1 file changed, 1 insertion(+)\n", True),
    ("git commit -m x", "[detached HEAD 1a2b3c4d5] x\n", True),
    ("git init && git commit -m x", "[main (root-commit) 1a2b3c4] x\n create mode 100644 a\n", True),
    ("git commit -m x 2>&1 | tail -1", " 2 files changed, 1 insertion(+)\n", True),
    ("git commit -m x | tail -1", " rename a => b (100%)\n", True),
    ("git commit -m x | tail -1", " mode change 100644 => 100755 b\n", True),
    ("git commit -m x | tail -1", " create mode 100644 b\n", True),
    ("git commit -m x > /dev/null", "", True),
    ("git commit -m x >/dev/null && git push", "Everything up-to-date\n", True),
    ("git commit -qm x", "", True),
    ("git commit -m 'a; b' -q && git status", "On branch main\n", True),
    ('git commit -m "one\n\ntwo" -q && git status', "On branch main\n", True),
    ("git commit -qm x", "fatal: failed to write commit object\n", False),
    ("git commit -m 'add the -q flag'", "nothing to commit, working tree clean\n", False),
    ("git commit --quiet -m x && git status", "nothing to commit, working tree clean\n", True),
    ("git commit -m x", "On branch main\nnothing to commit, working tree clean\n", False),
    ("git commit -m x", "npm ERR! the pre-commit hook failed\n", False),
    ("git commit -m x; ls -q", "nothing to commit\n", False),
])
def test_codex_a_commit_is_what_git_printed(tmp_path, command, printed, committed):
    """Codex sends no exit code for a shell command."""
    event = codex("bash-pass", tool_input={"command": command}, tool_response=printed)
    assert signals_after(tmp_path, event)["last_commit_ts"] == (1000 if committed else 0)


def test_only_codex_leaves_the_exit_code_to_the_text(tmp_path):
    """The adapter of OpenCode sends text too, and `tool_output` beside it; Claude Code sends the streams."""
    text = "== 1 failed, 3 passed in 0.10s ==\n"
    opencode = {"tool_name": "Bash", "timestamp": 1000, "tool_response": text, "tool_output": text}
    claude = payload("bash-pass", tool_response={"stdout": text, "stderr": ""})
    for event in (opencode, claude):
        signals = signals_after(tmp_path, {**event, "tool_input": {"command": "pytest | tail -1; git commit -m x"}})
        assert signals["last_test_result"]["failed"] == 1
        assert signals["recent_errors"] == []
        assert signals["last_commit_ts"] == 1000


def test_codex_a_test_run_with_failures_is_an_error(tmp_path):
    red = codex("bash-fail", tool_input={"command": "pytest"})
    green = codex("bash-pass", tool_input={"command": "pytest"}, timestamp=1010)
    signals = signals_after(tmp_path, red, green)
    assert [e["ts"] for e in signals["recent_errors"]] == [1000]
    assert "1 failed" in signals["recent_errors"][0]["error"]
    assert derive_mood(signals, 1020, 12) == ("victorious", None)


def test_codex_a_patch_is_an_edit(tmp_path):
    assert signals_after(tmp_path, codex("patch"))["last_edit_ts"] == 1000


def test_only_the_tool_hooks_run_in_the_background():
    """The agent does not wait for the hook of a tool call. The other events print context, which a background hook delivers late."""
    hooks = json.loads((Path(__file__).resolve().parents[1] / "hooks" / "hooks.json").read_text())["hooks"]
    background = {event for event, groups in hooks.items() for group in groups for hook in group["hooks"] if hook.get("async")}
    assert background == {"PostToolUse", "PostToolUseFailure"}
