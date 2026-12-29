"""Tests for `grep.py`: where a text stands."""
import pytest
from test_tx import blocks, home, result, row, said, use  # noqa: F401  (test_tx puts the scripts folder on sys.path)

import grep

ARGS = ["--since", "2026-12-01", "--all-projects"]


def lines(capsys, *argv):
    assert grep.main([*argv, *ARGS]) == 0
    return capsys.readouterr().out.splitlines()


@pytest.fixture
def talk(home, monkeypatch):
    monkeypatch.delenv("CLAUDE_CODE_SESSION_ID", raising=False)
    home.write("a", "s1", [
        row("u1", "user", {"content": "find the needle"}, second=1, origin={"kind": "human"}),
        said("u2", "m1", blocks("a needle here"), second=2),
        said("u3", "m1", [use("t1", "Bash", command="grep needle")], second=3),
        result("u4", "t1", 'x "needle" é y', second=4),
        said("u5", "m2", blocks("nothing"), second=5),
    ])
    home.write("a", "s2", [said("u6", "m3", blocks("Needle and\n\n  needle"), session="s2", second=6)])
    return home


def test_each_kind_newest_first_with_its_session_and_the_totals(talk, capsys):
    assert lines(capsys, "needle")[1:] == [
        "2026-12-20 10:00:06 s2 said: Needle and needle",
        '2026-12-20 10:00:04 s1 result Bash: x "needle" é y',
        '2026-12-20 10:00:03 s1 call Bash: command: grep needle',
        "2026-12-20 10:00:02 s1 said: a needle here",
        "2026-12-20 10:00:01 s1 human: find the needle",
        "total: 5 in 2 sessions: 1 human, 2 said, 1 call, 1 result",
    ]


def test_in_keeps_the_named_kinds(talk, capsys):
    assert lines(capsys, "needle", "--in", "human,call")[-1] == "total: 2 in 1 sessions: 1 human, 1 call"


@pytest.mark.parametrize("pattern, count", [('"needle" é', 1), ("ne+dle he", 1), ("(needle|nothing)", 6), ("^find", 1), (r"needle\W+é", 1), ("needle and", 0)])
def test_an_expression_or_a_text_that_json_escapes(talk, capsys, pattern, count):
    out = lines(capsys, pattern)
    assert out[1].startswith("0 matches") if not count else out[-1].startswith(f"total: {count} in")


def test_ignore_case(talk, capsys):
    assert lines(capsys, "NEEDLE AND", "-i")[-1].startswith("total: 1 in")


def test_by_counts_and_prints_no_text(talk, capsys):
    assert lines(capsys, "needle", "--by", "session,kind")[1:4] == ["1 s1 call", "1 s1 human", "1 s1 result"]


def test_this_session_is_left_out_and_the_scope_says_so(talk, capsys, monkeypatch):
    monkeypatch.setenv("CLAUDE_CODE_SESSION_ID", "s1")
    out = lines(capsys, "needle")
    assert out[0].endswith("without this session (s1)") and out[-1].startswith("total: 1 in 1 sessions")
    assert lines(capsys, "needle", "--session", "s1")[-1].startswith("total: 4 in 1 sessions")


def test_the_text_around_the_match_is_cut(talk, capsys):
    talk.write("a", "s3", [said("u9", "m9", blocks("a" * 50 + "pin" + "b" * 50), session="s3", second=9)])
    assert lines(capsys, "pin", "--chars", "5")[1].endswith("said: …aaaaapinbbbbb…")


def test_top_says_what_it_left_out(talk, capsys):
    out = lines(capsys, "needle", "--top", "1")
    assert out[2].startswith("(4 older matches: --top 5") and len(out) == 4


@pytest.mark.parametrize("argv", [["("], ["x", "--in", "agent"], ["x", "--by", "week"]])
def test_a_bad_argument_names_what_is_allowed(home, capsys, argv):
    with pytest.raises(SystemExit) as stop:
        grep.main(argv)
    assert stop.value.code == 2 and ("is not one of" in (err := capsys.readouterr().err) or "not a regular expression" in err)


@pytest.mark.parametrize("pattern", ['-m "fix: it"', 'command: git commit -m "fix', r'commit [^&]*-m "'])
def test_the_input_of_a_call_is_searched_as_the_agent_wrote_it(home, capsys, pattern):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash", command='git commit -m "fix: it"')])])
    assert lines(capsys, pattern)[-1].startswith("total: 1 in")


def test_by_tool_does_not_depend_on_how_the_expression_is_written(talk, capsys):
    for pattern in ('"needle" é', "(needle.) é"):
        assert lines(capsys, pattern, "--by", "tool")[1] == "1 Bash"


def test_only_the_whole_id_is_this_session(talk, capsys, monkeypatch):
    talk.write("a", "s11", [said("u9", "m9", blocks("needle"), session="s11")])
    monkeypatch.setenv("CLAUDE_CODE_SESSION_ID", "s11")
    assert lines(capsys, "needle")[-1].startswith("total: 5 in 2 sessions")


def test_a_match_with_no_time_and_a_match_at_the_edge(home, capsys):
    record = said("u1", "m1", blocks("12345pin12345"))
    del record["timestamp"]
    home.write("a", "s1", [record])
    assert grep.main(["pin", "--session", "s1", "--chars", "5"]) == 0
    assert capsys.readouterr().out.splitlines()[1] == "no time s1 said: 12345pin12345"
