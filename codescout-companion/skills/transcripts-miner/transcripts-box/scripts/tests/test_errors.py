"""Tests for `errors.py`: failed calls grouped by tool, class and first line."""
from test_tx import blocks, home, result, said, use  # noqa: F401  (test_tx puts the scripts folder on sys.path)

import errors

ARGS = ["--since", "2026-12-01", "--all-projects"]


def failing(home, *cases):
    rows = [said("u0", "m1", [use(f"t{i}", name) for i, (name, _, _) in enumerate(cases)])]
    rows += [result(f"r{i}", f"t{i}", content, flag) for i, (_, content, flag) in enumerate(cases)]
    home.write("a", "s1", rows)


def lines(capsys):
    return capsys.readouterr().out.splitlines()


def test_equal_failures_are_one_row_and_the_most_frequent_is_first(home, capsys):
    failing(home, ("Read", "File not found", True), ("Bash", "Exit code 1\nline 12", True), ("Bash", "Exit code 2", True))
    assert errors.main(ARGS) == 0
    out = lines(capsys)
    assert out[0].startswith("scope: ")
    assert out[1:] == ["2 Bash exit Exit code N", "1 Read tool_error File not found", "total: 1 tool_error, 2 exit"]


def test_each_class_has_its_own_total(home, capsys):
    failing(home, ("Bash", "no", True), ("box", "NOT DONE — x", None), ("run", blocks('{"exit_code": 1, "stderr": "boom"}'), None), ("ok", "fine", None))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[-1] == "total: 1 tool_error, 1 refused, 1 exit"


def test_a_json_answer_shows_its_message_not_its_first_brace(home, capsys):
    failing(home, ("call", blocks('{\n  "ok": false,\n  "error": "bad key"\n}'), None),
            ("run", blocks('{"exit_code": 1, "stdout": "", "stderr": "\\nboom\\nmore"}'), None),
            ("run", blocks('{"exit_code": 1, "stdout": ""}'), None))
    assert errors.main(ARGS) == 0
    assert set(lines(capsys)[1:-1]) == {"1 call refused bad key", "1 run exit boom", "1 run exit exit code N"}


def test_text_after_the_json_answer_does_not_hide_its_message(home, capsys):
    failing(home, ("run", blocks('{"exit_code": 1, "stderr": "boom"}', "[codescout] paths are relative to /w"), None))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[1] == "1 run exit boom"


def test_a_box_refusal_and_a_timeout_show_what_happened(home, capsys):
    failing(home, ("run", blocks('{"exit_code": 2, "stdout": "NOT DONE — no box\\nmore", "stderr": "noise"}'), None),
            ("run", blocks('{"exit_code": null, "timed_out": true, "stderr": "Command timed out after 30 seconds"}'), None))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[1:] == ["1 run refused NOT DONE — no box", "1 run timeout Command timed out after N seconds",
                                 "total: 1 refused, 1 timeout"]


def test_a_traceback_shows_its_last_line(home, capsys):
    failing(home, ("run", blocks('{"exit_code": 1, "stderr": "Traceback (most recent call last):\\n  File x\\nKeyError: a\\n"}'), None))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[1] == "1 run exit KeyError: a"


def test_top_says_how_many_rows_it_left_out(home, capsys):
    failing(home, ("Bash", "a", True), ("Bash", "b", True), ("Bash", "c", True))
    assert errors.main([*ARGS, "--top", "1"]) == 0
    assert lines(capsys)[2:] == ["(2 more rows: --top 3)", "total: 3 tool_error"]


def test_the_text_is_cut_at_100_characters(home, capsys):
    failing(home, ("Bash", "x" * 300, True))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[1] == "1 Bash tool_error " + "x" * 100


def test_nothing_found_says_so(home, capsys):
    assert errors.main(ARGS) == 0
    out = lines(capsys)
    assert out[0].startswith("scope: Claude Code, 0 profiles") and out[1].startswith("0 failed calls")
