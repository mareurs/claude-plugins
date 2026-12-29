"""Tests for `calls.py`: how often a tool is called."""
import pytest
from test_tx import home, result, said, use  # noqa: F401  (test_tx puts the scripts folder on sys.path)

import calls

ARGS = ["--since", "2026-12-01", "--all-projects"]


@pytest.fixture
def work(home):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash", command="git log"), use("t2", "Bash", command="ls")]),
                           result("u2", "t1", "Exit code 1", True), said("u3", "m2", [use("t3", "Agent", subagent_type="Plan")])])
    home.write("a", "s1", [said("u4", "m3", [use("t4", "Bash", command="git show")])], agent="agent-7")
    home.write("b", "s2", [said("u5", "m4", [use("t5", "Read", path="git")], session="s2")])
    return home


def lines(capsys, *argv):
    assert calls.main([*argv, *ARGS]) == 0
    return capsys.readouterr().out.splitlines()[1:]


def test_calls_per_tool_and_the_totals(work, capsys):
    assert lines(capsys) == ["3 Bash", "1 Agent", "1 Read", "total: 5 calls in 2 sessions, 1 of them by subagents"]


def test_tool_and_input_filter_the_calls(work, capsys):
    assert lines(capsys, "--tool", "Bash", "--input", "git (log|show)", "--by", "agent") == [
        "1 main", "1 subagent", "total: 2 calls in 1 sessions, 1 of them by subagents"]


def test_a_text_of_the_result_is_no_match(work, capsys):
    assert lines(capsys, "--input", "Exit code")[0].startswith("0 calls")


def test_by_type_and_by_class(work, capsys):
    assert lines(capsys, "--tool", "Agent", "--by", "type")[0] == "1 Plan"
    assert lines(capsys, "--tool", "Bash", "--by", "class")[:2] == ["2 ok", "1 exit"]


def test_by_day_stays_in_the_order_of_time(home, capsys):
    rows = [said(f"u{i}", f"m{i}", [use(f"t{i}", "Bash")]) for i in range(3)]
    for record, day in zip(rows, ("20", "21", "21")):
        record["timestamp"] = f"2026-12-{day}T10:00:00Z"
    home.write("a", "s1", rows)
    assert lines(capsys, "--by", "day")[:2] == ["1 2026-12-20", "2 2026-12-21"]


@pytest.mark.parametrize("pattern", ['"command": "git commit', '"command": ".*é', '"é"', 'commit -m "é"', "command: git .*é"])
def test_input_is_matched_as_text_and_as_json(home, capsys, pattern):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash", command='git commit -m "é"')])])
    assert lines(capsys, "--input", pattern)[-1].startswith("total: 1 calls")


def test_by_type_of_a_skill(home, capsys):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Skill", skill="x:y")])])
    assert lines(capsys, "--by", "type")[0] == "1 x:y"
