"""Tests for `session.py`: one session in the order of time."""
from test_tx import home, result, row, said, use  # noqa: F401  (test_tx puts the scripts folder on sys.path)

import session

ARGS = ["--since", "2026-12-01", "--all-projects"]


def test_prompts_calls_and_failures_in_order(home, capsys):
    home.write("a", "abc1", [
        row("u3", "user", {"content": "<task-notification>"}, second=9, session="abc1", origin={"kind": "task-notification"}),
        row("u1", "user", {"content": "fix\n  it"}, second=1, session="abc1", origin={"kind": "human"}),
        said("u2", "m1", [use("t1", "Bash", command="ls"), use("t2", "Read", path="x")], second=3, session="abc1"),
        result("u4", "t1", "Exit code 1", True, second=4, session="abc1"),
        result("u5", "t2", "fine", second=5, session="abc1"),
    ])
    assert session.main([*ARGS, "abc"]) == 0
    assert capsys.readouterr().out.splitlines()[1:] == [
        "2026-12-20 10:00:01 human fix it",
        '2026-12-20 10:00:03 call Bash {"command": "ls"} -> tool_error: Exit code 1',
        '2026-12-20 10:00:03 call Read {"path": "x"}',
        "2026-12-20 10:00:09 prompt <task-notification>",
    ]


def test_a_subagent_row_names_the_agent(home, capsys):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash")])], agent="agent-7")
    assert session.main([*ARGS, "s1"]) == 0
    assert capsys.readouterr().out.splitlines()[1] == "2026-12-20 10:00:00 [agent-7] call Bash {}"


def test_each_text_is_cut_at_160_characters(home, capsys):
    home.write("a", "s1", [row("u1", "user", {"content": "x" * 500}, origin={"kind": "human"})])
    assert session.main([*ARGS, "s1"]) == 0
    assert capsys.readouterr().out.splitlines()[1] == "2026-12-20 10:00:00 human " + "x" * 160


def test_no_session_is_refused(home, capsys):
    assert session.main(ARGS) == 2
    assert capsys.readouterr().out.startswith("NOT DONE — ")


def test_a_prefix_of_two_sessions_is_refused_and_names_both(home, capsys):
    for sid in ("abc1", "abc2"):
        home.write("a", sid, [said(f"u{sid}", f"m{sid}", [use(f"t{sid}", "Bash")], session=sid)])
    assert session.main([*ARGS, "abc"]) == 2
    out = capsys.readouterr().out
    assert out.startswith("NOT DONE — ") and "abc1" in out and "abc2" in out


def test_nothing_found_says_so(home, capsys):
    assert session.main([*ARGS, "zz"]) == 0
    out = capsys.readouterr().out.splitlines()
    assert out[0].startswith("scope: ") and out[1].startswith("0 events")


def test_the_session_flag_names_the_session_too(home, capsys):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash")])])
    assert session.main([*ARGS, "--session", "s1"]) == 0
    assert capsys.readouterr().out.splitlines()[1].endswith("call Bash {}")
