"""Tests for `errors.py`: failed calls grouped by tool, class and first line."""
import pytest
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
    failing(home, ("Read", "File not found", True), ("Bash", "Exit code 1\nline 12", True), ("Bash", "Exit code 1", True))
    assert errors.main(ARGS) == 0
    out = lines(capsys)
    assert out[0].startswith("scope: ")
    assert out[1:] == ["2 Bash exit exit code 1", "1 Read tool_error File not found",
                       "calls: Read 1 (1 failed), Bash 2 (2 exit)", "total: 1 tool_error, 2 exit"]


def test_each_class_has_its_own_total(home, capsys):
    failing(home, ("Bash", "no", True), ("box", "NOT DONE — x", None), ("run", blocks('{"exit_code": 1, "stderr": "boom"}'), None), ("ok", "fine", None))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[-1] == "total: 1 tool_error, 1 refused, 1 exit"


def test_a_json_answer_shows_its_message_not_its_first_brace(home, capsys):
    failing(home, ("call", blocks('{\n  "ok": false,\n  "error": "bad key"\n}'), None),
            ("run", blocks('{"exit_code": 1, "stdout": "", "stderr": "\\nboom\\nmore"}'), None),
            ("run", blocks('{"exit_code": 1, "stdout": ""}'), None))
    assert errors.main(ARGS) == 0
    assert set(lines(capsys)[1:-2]) == {"1 call refused bad key", "1 run exit boom", "1 run exit exit code 1"}


def test_text_after_the_json_answer_does_not_hide_its_message(home, capsys):
    failing(home, ("run", blocks('{"exit_code": 1, "stderr": "boom"}', "[codescout] paths are relative to /w"), None))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[1] == "1 run exit boom"


def test_a_box_refusal_and_a_timeout_show_what_happened(home, capsys):
    failing(home, ("run", blocks('{"exit_code": 2, "stdout": "NOT DONE — no box\\nmore", "stderr": "noise"}'), None),
            ("run", blocks('{"exit_code": null, "timed_out": true, "stderr": "Command timed out after 30 seconds"}'), None))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[1:] == ["1 run refused NOT DONE — no box", "1 run timeout Command timed out after N seconds",
                                 "calls: run 2 (2 failed)", "total: 1 refused, 1 timeout"]


def test_a_traceback_shows_its_last_line(home, capsys):
    failing(home, ("run", blocks('{"exit_code": 1, "stderr": "Traceback (most recent call last):\\n  File x\\nKeyError: a\\n"}'), None))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[1] == "1 run exit KeyError: a"


def test_top_says_how_many_rows_it_left_out(home, capsys):
    failing(home, ("Bash", "a", True), ("Bash", "b", True), ("Bash", "c", True))
    assert errors.main([*ARGS, "--top", "1"]) == 0
    assert lines(capsys)[2:] == ["(2 more rows: --top 3)", "calls: Bash 3 (3 failed)", "total: 3 tool_error"]


def test_the_text_is_cut_at_100_characters(home, capsys):
    failing(home, ("Bash", "x" * 300, True))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[1] == "1 Bash tool_error " + "x" * 100


def test_nothing_found_says_so(home, capsys):
    assert errors.main(ARGS) == 0
    out = lines(capsys)
    assert out[0].startswith("scope: Claude Code, 0 profiles") and out[1].startswith("0 failed calls")


@pytest.mark.parametrize("command, program", [
    ("grep -q x f", "grep"),
    ("cd /w && grep x f", "grep"),
    ("cat f | jq '.a | .b; .c'", "jq"),
    ("ls a; /usr/bin/diff a b 2>&1", "diff"),
    ("ls a\nA=1 ./run.sh &> log", "run.sh"),
    ("for f in a b; do test -f $f; done", "test"),
    ("if true; then rg x; fi", "rg"),
    ("python3 - <<'EOF'\nimport os; os.x()\nEOF", "python3"),
    ("python3 - <<EOF > out\nit's; a\nEOF\ncmp out in  ", "cmp"),
    ("ls a\n# the end; really", "ls"),
    ("ls a && echo yes", "ls"),
])
def test_an_exit_with_no_message_names_the_last_command(home, capsys, command, program):
    home.write("a", "s1", [said("u0", "m1", [use("t1", "run", command=command)]),
                           result("r1", "t1", blocks('{"exit_code": 2, "stdout": ""}'))])
    assert errors.main(ARGS) == 0
    assert lines(capsys)[1] == f"1 run exit exit code 2 ({program})"


@pytest.mark.parametrize("command", ["echo 'open", "", "$(x)", None, 7])
def test_a_command_that_cannot_be_read_leaves_the_code(home, capsys, command):
    home.write("a", "s1", [said("u0", "m1", [use("t1", "Bash", command=command)]), result("r1", "t1", "Exit code 127", True)])
    assert errors.main(ARGS) == 0
    assert lines(capsys)[1] == "1 Bash exit exit code 127"


def test_the_calls_line_counts_the_calls_that_worked_too(home, capsys):
    failing(home, ("Bash", "Exit code 1", True), ("Bash", "no", True), ("Bash", "fine", None), ("Read", "fine", None))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[-2] == "calls: Bash 3 (1 failed, 1 exit)"


def test_the_calls_line_names_ten_tools(home, capsys):
    failing(home, *[(f"T{i:02}", "no", True) for i in range(12)])
    assert errors.main(ARGS) == 0
    line = lines(capsys)[-2]
    assert line.count("failed") == 10 and line.endswith(", and 2 more tools")


def test_no_failure_says_how_many_calls_were_read(home, capsys):
    failing(home, ("Bash", "fine", None))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[1].startswith("0 failed calls of 1.")


def test_half_an_emoji_does_not_stop_the_output(home, capsys):
    failing(home, ("Bash", "bad \ud83d end", True))
    assert errors.main(ARGS) == 0
    assert lines(capsys)[1] == "1 Bash tool_error bad ? end"
