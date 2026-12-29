"""Tests for `cost.py`: tokens per session and model."""
from test_tx import home, said  # noqa: F401  (test_tx puts the scripts folder on sys.path)

import cost

ARGS = ["--since", "2026-12-01", "--all-projects"]


def rows(capsys):
    return [line.split() for line in capsys.readouterr().out.splitlines()[1:]]


def test_tokens_per_session_and_model_with_a_total(home, capsys):
    home.write("a", "s1", [said("u1", "m1", []), said("u2", "m1", []), said("u3", "m2", [], out=5, model="claude-y")])
    home.write("a", "s2", [said("u4", "m3", [], out=100, session="s2")])
    assert cost.main(ARGS) == 0
    assert rows(capsys) == [
        ["session", "model", "input", "cache_write", "cache_read", "output"],
        ["s2", "claude-x", "1", "2", "3", "100"],
        ["s1", "claude-x", "1", "2", "3", "10"],
        ["s1", "claude-y", "1", "2", "3", "5"],
        ["total", "-", "3", "6", "9", "115"],
    ]


def test_a_subagent_counts_for_its_session(home, capsys):
    home.write("a", "s1", [said("u1", "m1", [])])
    home.write("a", "s1", [said("u2", "m2", [], out=7)], agent="agent-7")
    assert cost.main(ARGS) == 0
    assert rows(capsys)[1] == ["s1", "claude-x", "2", "4", "6", "17"]


def test_nothing_found_says_so(home, capsys):
    assert cost.main(ARGS) == 0
    out = capsys.readouterr().out.splitlines()
    assert out[0].startswith("scope: ") and out[1].startswith("0 messages")
