"""Tests for `records.py`: what the harness records."""
import pytest
from test_tx import blocks, home, result, row, said  # noqa: F401  (test_tx puts the scripts folder on sys.path)

import records

ARGS = ["--since", "2026-12-01", "--all-projects"]


@pytest.fixture
def log(home):
    rows = [
        said("u1", "m1", blocks("x")), result("u2", "t1", "fine"),
        row("u3", "user", {"content": "hi"}, origin={"kind": "human"}), row("u4", "user", {"content": "hook"}, isMeta=True),
        {**row("u5", "system", None, second=5), "subtype": "compact_boundary", "compactMetadata": {"trigger": "auto"}},
        {**row("u6", "attachment", None), "attachment": {"type": "hook_success", "hookEvent": "Stop"}},
        {"type": "queue-operation", "operation": "enqueue", "timestamp": "2026-12-20T10:00:07Z", "sessionId": "s1"},
        {"type": "mode", "mode": "auto"}, {"type": "mode", "mode": "auto"},
    ]
    home.write("a", "s1", rows)
    home.write("b", "s1", rows)  # a copy
    return home


def lines(capsys, *argv, args=ARGS):
    assert records.main([*argv, *args]) == 0
    return capsys.readouterr().out.splitlines()[1:]


def test_each_kind_once(log, capsys):
    assert lines(capsys) == ["1 assistant", "1 attachment/hook_success/Stop", "1 queue-operation/enqueue", "1 system/compact_boundary",
                             "1 user/human", "1 user/meta", "1 user/tool_result", "total: 7 records"]


def test_lines_with_no_time_show_with_a_session_only_and_a_copy_counts_once(log, capsys):
    assert "2 mode" in lines(capsys, "--session", "s1", args=[])


@pytest.mark.parametrize("kind, count", [("compact_boundary", 1), ("user/meta", 1), ("^meta$|meta", 1), ("meta", 1), ("^user", 3), ("system/compact", 1), ("Stop$", 1)])
def test_kind_is_an_expression_on_the_whole_path(log, capsys, kind, count):
    assert lines(capsys, "--kind", kind)[-1] == f"total: {count} records"


def test_show_prints_the_newest_as_json_without_the_envelope(log, capsys):
    assert lines(capsys, "--kind", "compact_boundary|enqueue", "--show", "1") == [
        '2026-12-20 10:00:07 s1 queue-operation/enqueue: {"operation":"enqueue"}', "total: 2 records"]
    assert '"trigger":"auto"' in lines(capsys, "--kind", "compact", "--show", "1")[0]


def test_contains_is_plain_text(log, capsys):
    assert lines(capsys, "--contains", "compactMetadata")[-1] == "total: 1 records"
    assert lines(capsys, "--contains", "compact.*")[0].startswith("0 records")


def test_what_show_prints_can_be_given_to_contains(log, capsys):
    for text in ('"trigger":"auto"', '"trigger": "auto"'):
        assert lines(capsys, "--contains", text)[-1] == "total: 1 records"


def test_contains_and_kind_both_hold(log, capsys):
    assert lines(capsys, "--contains", "compactMetadata", "--kind", "user")[0].startswith("0 records")


def test_show_prints_the_oldest_of_the_newest_first(log, capsys):
    out = lines(capsys, "--kind", "compact|enqueue|assistant", "--show", "2")
    assert [line.split()[3] for line in out[:2]] == ["system/compact_boundary:", "queue-operation/enqueue:"]
