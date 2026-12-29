"""Tests for `session.py`: one session in the order of time."""
from test_tx import blocks, home, result, row, said, use  # noqa: F401  (test_tx puts the scripts folder on sys.path)

import session

HUMAN = {"kind": "human"}


def lines(capsys, *argv):
    assert session.main(list(argv)) == 0
    return capsys.readouterr().out.splitlines()[1:]


def conversation(home):
    home.write("a", "abc1", [
        row("u1", "user", {"content": "fix\n  it"}, second=1, session="abc1", origin=HUMAN),
        said("u2", "m1", blocks("I look."), second=2, session="abc1"),
        said("u3", "m1", [use("t1", "Bash", command="ls"), use("t2", "Read", path="x")], second=3, session="abc1"),
        result("u4", "t1", "Exit code 1", True, second=4, session="abc1"),
        result("u5", "t2", "fine", second=5, session="abc1"),
        said("u6", "m2", blocks("Done."), second=8, session="abc1"),
        row("u7", "user", {"content": "<task-notification>"}, second=9, session="abc1", origin={"kind": "task-notification"}),
    ])


def test_the_texts_in_order_and_the_calls_between_them_on_one_line(home, capsys):
    conversation(home)
    assert lines(capsys, "abc") == [
        "2026-12-20 10:00:01 human fix it",
        "2026-12-20 10:00:02 said I look.",
        "2026-12-20 10:00:03 (2 calls: Bash 1, Read 1; 1 failed)",
        "2026-12-20 10:00:08 said Done.",
        "2026-12-20 10:00:09 prompt <task-notification>",
    ]


def test_calls_lists_each_call_and_why_it_failed(home, capsys):
    conversation(home)
    assert lines(capsys, "abc", "--calls")[2:4] == [
        '2026-12-20 10:00:03 call Bash command: ls -> exit: Exit code 1', '2026-12-20 10:00:03 call Read path: x']


def test_results_lists_the_answers(home, capsys):
    conversation(home)
    assert lines(capsys, "abc", "--results")[2:6] == [
        '2026-12-20 10:00:03 call Bash command: ls', '2026-12-20 10:00:03 call Read path: x',
        "2026-12-20 10:00:04 result Bash exit: Exit code 1", "2026-12-20 10:00:05 result Read ok: fine"]


def test_a_window_of_time(home, capsys):
    conversation(home)
    assert lines(capsys, "abc", "--since", "2026-12-20T10:00:02", "--until", "2026-12-20T10:00:08") == [
        "2026-12-20 10:00:02 said I look.", "2026-12-20 10:00:03 (2 calls: Bash 1, Read 1; 1 failed)"]


def test_an_old_session_of_another_project_is_found_with_no_flag(home, capsys):
    home.write("a", "s1", [{**said("u1", "m1", blocks("old"), cwd="/elsewhere"), "timestamp": "2025-01-01T00:00:00Z"}])
    assert lines(capsys, "s1") == ["2025-01-01 00:00:00 said old"]


def test_a_copy_that_goes_on_in_a_second_profile_is_one_conversation(home, capsys):
    first = said("u1", "m1", blocks("one"), second=1)
    home.write("a", "s1", [first, said("u2", "m2", blocks("two"), second=2)])
    home.write("b", "s1", [first, said("u3", "m3", blocks("three"), second=3)])
    assert [line.split()[-1] for line in lines(capsys, "s1")] == ["one", "two", "three"]


def test_subagents_are_named_and_shown_on_request(home, capsys):
    home.write("a", "s1", [said("u1", "m1", blocks("main"), second=1)])
    home.write("a", "s1", [said("u2", "m2", blocks("sub"), second=2)], agent="agent-7")
    assert lines(capsys, "s1") == ["2026-12-20 10:00:01 said main", "(1 subagents, read one by its id or all with --agents: agent-7)"]
    assert lines(capsys, "s1", "--agents")[1] == "2026-12-20 10:00:02 [agent-7] said sub"
    assert lines(capsys, "agent-7") == ["2026-12-20 10:00:02 said sub"]


def test_texts_are_cut_and_chars_0_is_the_whole_text(home, capsys):
    home.write("a", "s1", [row("u1", "user", {"content": "x" * 700}, origin=HUMAN), said("u2", "m1", blocks("a\nb"), second=1)])
    assert lines(capsys, "s1")[0] == "2026-12-20 10:00:00 human " + "x" * 600 + "…"
    assert lines(capsys, "s1", "--chars", "0") == ["2026-12-20 10:00:00 human " + "x" * 700, "2026-12-20 10:00:01 said a", "b"]


def test_last_counts_from_the_end_and_says_what_it_left_out(home, capsys):
    home.write("a", "s1", [said(f"u{i}", f"m{i}", blocks(f"text {i}"), second=i) for i in range(5)])
    got = lines(capsys, "s1", "--last", "2")
    assert got[0].startswith("(3 earlier lines: --last 5") and [line[-6:] for line in got[1:]] == ["text 3", "text 4"]
    assert len(lines(capsys, "s1", "--last", "0")) == 5


def test_two_sessions_in_one_call(home, capsys):
    for sid in ("abc1", "xyz2"):
        home.write("a", sid, [said(f"u{sid}", f"m{sid}", blocks(sid), session=sid)])
    assert session.main(["abc", "xyz"]) == 0
    out = capsys.readouterr().out
    assert out.count("scope: ") == 2 and "said abc1" in out and "said xyz2" in out


def test_no_session_is_refused(home, capsys):
    assert session.main([]) == 2
    assert capsys.readouterr().out.startswith("NOT DONE — ")


def test_a_prefix_of_two_sessions_is_refused_and_names_both(home, capsys):
    for sid in ("abc1", "abc2"):
        home.write("a", sid, [said(f"u{sid}", f"m{sid}", [use(f"t{sid}", "Bash")], session=sid)])
    assert session.main(["abc"]) == 2
    out = capsys.readouterr().out
    assert "NOT DONE — " in out and "abc1" in out and "abc2" in out


def test_nothing_found_says_so(home, capsys):
    assert lines(capsys, "zz")[0].startswith("0 events. Check the id")
    assert "without --since" in lines(capsys, "zz", "--since", "7d")[0]


def test_the_session_flag_names_the_session_too(home, capsys):
    home.write("a", "s1", [said("u1", "m1", blocks("x"))])
    assert lines(capsys, "--session", "s1") == ["2026-12-20 10:00:00 said x"]


def test_the_calls_of_each_agent_are_on_a_line_of_its_own(home, capsys):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash")], second=1), said("u2", "m2", [use("t2", "Edit")], second=3)])
    home.write("a", "s1", [said("u3", "m3", [use("t3", "Read")], second=2), said("u4", "m4", blocks("sub"), second=4)], agent="agent-7")
    assert lines(capsys, "s1", "--agents") == [
        "2026-12-20 10:00:01 (2 calls: Bash 1, Edit 1)", "2026-12-20 10:00:02 [agent-7] (1 call: Read 1)", "2026-12-20 10:00:04 [agent-7] said sub"]


def test_two_subagents_with_one_prefix_are_refused_by_their_own_ids(home, capsys):
    for sid, agent in (("s1", "agent-7"), ("s1", "agent-70"), ("s2", "agent-71")):
        home.write("a", sid, [said(f"u{agent}", f"m{agent}", blocks("x"), session=sid)], agent=agent)
    assert session.main(["agent-7"]) == 2
    assert "agent-7 agent-70 agent-71" in capsys.readouterr().out


def test_a_failure_after_until_still_belongs_to_the_call(home, capsys):
    conversation(home)
    assert lines(capsys, "abc", "--until", "2026-12-20T10:00:04")[-1].endswith("Read 1; 1 failed)")


def test_a_long_input_and_an_empty_text(home, capsys):
    home.write("a", "s1", [said("u1", "m1", blocks(" ")), said("u2", "m2", [use("t1", "Bash", command="x" * 300)], second=1)])
    [only] = lines(capsys, "s1", "--calls")
    assert only.endswith("x…") and len(only) < 210


def test_ten_subagents_are_named(home, capsys):
    for i in range(11):
        home.write("a", "s1", [said(f"u{i}", f"m{i}", blocks("x"))], agent=f"agent-{i}")
    assert lines(capsys, "s1")[-1].count("agent-") == 10 and "11 subagents" in lines(capsys, "s1")[-1]


def test_the_worst_of_two_answers_is_the_exit_code(home, capsys):
    for sid in ("abc1", "abc2", "xyz"):
        home.write("a", sid, [said(f"u{sid}", f"m{sid}", blocks("x"), session=sid)])
    assert session.main(["abc", "xyz"]) == 2


def test_the_calls_of_two_copies_are_in_the_order_of_time(home, capsys):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash")], second=1), said("u2", "m2", blocks("end"), second=9)])
    home.write("b", "s1", [said("u3", "m3", [use("t2", "Bash")], second=5)])
    assert lines(capsys, "s1") == ["2026-12-20 10:00:01 (2 calls: Bash 2)", "2026-12-20 10:00:09 said end"]


def test_a_line_with_no_time_does_not_stop_the_output(home, capsys):
    record = said("u1", "m1", blocks("x"))
    del record["timestamp"]
    home.write("a", "s1", [record, said("u2", "m2", blocks("y"))])
    assert lines(capsys, "s1") == ["2026-12-20 10:00:00 said y"]
