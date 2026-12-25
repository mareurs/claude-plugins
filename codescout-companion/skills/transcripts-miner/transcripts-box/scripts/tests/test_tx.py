"""Tests for `tx.py`, the reader of the transcripts box. Made-up transcripts only."""
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

import pytest

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import tx  # noqa: E402

T = "2026-12-20T10:00:%02d.000Z"


class Home:
    """Writes transcripts into made-up profiles. Each file gets a later modification time than the one before."""

    def __init__(self, root):
        self.root = root
        self.clock = datetime(2026, 12, 21, tzinfo=timezone.utc).timestamp()  # after every record

    def write(self, profile, session, rows, agent=None, raw_tail="", name=None):
        folder = self.root / profile / "projects" / "-w-app"
        if agent:
            folder = folder / session / "subagents"
        folder.mkdir(parents=True, exist_ok=True)
        path = folder / f"{agent or name or session}.jsonl"
        path.write_text("".join(json.dumps(r) + "\n" for r in rows) + raw_tail, encoding="utf-8")
        self.clock += 60
        os.utime(path, (self.clock, self.clock))
        return path


def row(uuid, kind, message, session="s1", cwd="/w/app", second=0, **extra):
    return {"uuid": uuid, "type": kind, "sessionId": session, "cwd": cwd, "timestamp": T % second, "message": message, **extra}


def said(uuid, mid, content, out=10, model="claude-x", **kw):
    usage = {"input_tokens": 1, "cache_creation_input_tokens": 2, "cache_read_input_tokens": 3, "output_tokens": out}
    return row(uuid, "assistant", {"id": mid, "model": model, "usage": usage, "content": content}, **kw)


def use(tid, name, **inp):
    return {"type": "tool_use", "id": tid, "name": name, "input": inp}


def result(uuid, tid, content, is_error=None, **kw):
    block = {"type": "tool_result", "tool_use_id": tid, "content": content}
    if is_error is not None:
        block["is_error"] = is_error
    return row(uuid, "user", {"role": "user", "content": [block]}, **kw)


def blocks(*texts):
    return [{"type": "text", "text": t} for t in texts]


@pytest.fixture
def home(tmp_path, monkeypatch):
    monkeypatch.setenv("TX_PROFILES", os.pathsep.join([str(tmp_path / "a"), str(tmp_path / "b")]))
    return Home(tmp_path)


def test_usage_counts_once_per_message(home):
    home.write("a", "s1", [said("u1", "m1", blocks("x")), said("u2", "m1", [use("t1", "Bash")])])
    assert [m.usage["output_tokens"] for m in tx.messages()] == [10]


def test_a_synthetic_message_is_not_counted(home):
    home.write("a", "s1", [said("u1", "m1", [], model="<synthetic>")])
    assert list(tx.messages()) == []


def test_a_session_copied_to_a_second_profile_counts_once(home):
    rows = [said("u1", "m1", [use("t1", "Bash")]), result("u2", "t1", "fine")]
    home.write("a", "s1", rows)
    home.write("b", "s1", rows)
    assert len(list(tx.messages())) == 1
    assert [c.result for c in tx.tool_calls()] == ["fine"]


def test_a_copy_that_goes_on_gives_the_result_to_a_call_that_was_open(home):
    call = said("u1", "m1", [use("t1", "Bash")])
    home.write("a", "s1", [call])
    home.write("b", "s1", [call, result("u2", "t1", "late")])
    assert [c.result for c in tx.tool_calls()] == ["late"]


def test_a_fork_adds_only_its_new_turns(home):
    shared = [said("u1", "m1", []), said("u2", "m2", [])]
    home.write("a", "s1", shared)
    home.write("a", "s2", shared + [said("u3", "m3", [], session="s2")])
    assert [r["uuid"] for r in tx.records()] == ["u1", "u2", "u3"]


def test_failure_classes(home):
    outcome = {
        "Bash": ("Exit code 1", True),
        "box": (blocks("NOT DONE — no such box"), None),
        "view": (blocks("NOT SHOWN — no such box"), None),
        "call": (blocks('{"ok": false, "error": "bad"}'), None),
        "run": (blocks('{"exit_code": 2, "stderr": "boom"}'), None),
        "good": (blocks('{"exit_code": 0, "stdout": "NOT DONE"}'), None),
        "both": (blocks('{"exit_code": 2}'), True),
        "ok": (blocks("fine"), False),
    }
    rows = [said("u0", "m1", [use(n, n) for n in [*outcome, "pending"]])]
    rows += [result(f"r-{n}", n, c, e) for n, (c, e) in outcome.items()]
    home.write("a", "s1", rows)
    assert {c.name: c.failure for c in tx.tool_calls()} == {
        "Bash": "tool_error", "box": "refused", "view": "refused", "call": "refused", "run": "exit",
        "good": None, "both": "tool_error", "ok": None, "pending": None,
    }


def test_a_run_command_answer_with_a_second_block_keeps_its_exit_code(home):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "run")]),
                           result("u2", "t1", blocks('{"exit_code": 3}', "[codescout] paths are relative to /w"))])
    assert [c.failure for c in tx.tool_calls()] == ["exit"]


def test_result_shapes(home):
    home.write("a", "s1", [
        said("u1", "m1", [use("t1", "listed", a=1), use("t2", "plain"), use("t3", "image"), use("t4", "pending")]),
        result("u2", "t1", blocks("a", "b")), result("u3", "t2", "text"),
        result("u4", "t3", [{"type": "image", "source": {}}]),
    ])
    calls = list(tx.tool_calls())
    assert [c.result for c in calls] == ["a\nb", "text", "", None]
    assert calls[0].input == {"a": 1}


def test_half_a_line_at_the_end_is_skipped(home):
    home.write("a", "s1", [said("u1", "m1", [])], raw_tail='{"uuid": "u2", "type": "assis')
    assert [r["uuid"] for r in tx.records()] == ["u1"]


def test_lines_that_are_no_record_are_skipped(home):
    home.write("a", "s1", [{"type": "mode"}, said("u1", "m1", [])], raw_tail='[1]\n"text"\nnull\n\n')
    assert [r["uuid"] for r in tx.records()] == ["u1"]


def test_project_keeps_subfolders_not_siblings(home):
    home.write("a", "s1", [said(f"u{i}", f"m{i}", [], cwd=c) for i, c in enumerate(["/w/app", "/w/app/src", "/w/app-old", "/w"])])
    assert [r["cwd"] for r in tx.records(project="/w/app")] == ["/w/app", "/w/app/src"]


def test_session_is_a_prefix(home):
    home.write("a", "abc1", [said("u1", "m1", [], session="abc1")])
    home.write("a", "abd2", [said("u2", "m2", [], session="abd2")])
    assert [r["sessionId"] for r in tx.records(session="abc")] == ["abc1"]


def test_since_compares_the_time_of_the_record(home):
    home.write("a", "s1", [said("u1", "m1", [], second=1), said("u2", "m2", [], second=30)])
    since = datetime(2026, 12, 20, 10, 0, 15, tzinfo=timezone.utc)
    os.utime(next(home.root.rglob("*.jsonl")), (since.timestamp() + 60,) * 2)
    assert [r["uuid"] for r in tx.records(since=since)] == ["u2"]


def test_subagent_records_name_the_agent_and_the_session(home):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash")])], agent="agent-7")
    home.write("a", "s1", [said("u2", "m2", [])])
    assert [(m.session, m.agent) for m in tx.messages()] == [("s1", "agent-7"), ("s1", None)]
    assert [c.agent for c in tx.tool_calls()] == ["agent-7"]


def test_human_prompts(home):
    home.write("a", "s1", [
        row("u1", "user", {"content": "do it"}, origin={"kind": "human"}),
        row("u2", "user", {"content": "<task-notification>"}, origin={"kind": "task-notification"}),
        row("u3", "user", {"content": blocks("from", "blocks")}),
        result("u4", "t1", "not a prompt"),
    ])
    assert [(p.text, p.human) for p in tx.prompts()] == [("do it", True), ("<task-notification>", False), ("from\nblocks", False)]


@pytest.fixture
def user_home(tmp_path, monkeypatch):
    monkeypatch.delenv("TX_PROFILES", raising=False)
    monkeypatch.delenv("CLAUDE_CONFIG_DIR", raising=False)
    monkeypatch.setenv("HOME", str(tmp_path))
    return tmp_path


def test_profiles_with_only_the_default_folder(user_home):
    (user_home / ".claude" / "projects").mkdir(parents=True)
    assert tx.profiles() == [user_home / ".claude"]


def test_profiles_adds_the_config_dir_and_the_siblings(user_home, monkeypatch, tmp_path_factory):
    outside = tmp_path_factory.mktemp("outside")
    for folder in (outside, user_home / ".claude", user_home / ".claude-x"):
        (folder / "projects").mkdir(parents=True)
    (user_home / ".claude-y").mkdir()
    (user_home / ".claude-z").symlink_to(user_home / ".claude-x")
    monkeypatch.setenv("CLAUDE_CONFIG_DIR", str(outside))
    assert tx.profiles() == [outside, user_home / ".claude", user_home / ".claude-x"]


def test_no_profile_gives_no_record(user_home):
    assert tx.profiles() == [] and list(tx.records()) == []


@pytest.mark.parametrize("text, hours", [("7d", 168), ("24h", 24)])
def test_parse_since_counts_back(text, hours):
    back = datetime.now(timezone.utc) - tx.parse_since(text)
    assert abs(back.total_seconds() - hours * 3600) < 5


def test_parse_since_reads_a_date_as_utc():
    assert tx.parse_since("2026-12-01") == datetime(2026, 12, 1, tzinfo=timezone.utc)


@pytest.mark.parametrize("text", ["yesterday", "", "7", "7w"])
def test_parse_since_refuses(text):
    with pytest.raises(ValueError):
        tx.parse_since(text)


def parse(argv):
    import argparse
    parser = argparse.ArgumentParser()
    tx.add_filters(parser)
    return parser.parse_args(argv)


def test_filters_default_to_this_repository_and_seven_days(home, monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    got = tx.filters(parse([]))
    assert got["project"] == str(tmp_path) and got["session"] is None
    assert abs((datetime.now(timezone.utc) - got["since"]).total_seconds() - 7 * 86400) < 5


def test_all_projects_drops_the_project_filter(home):
    assert tx.filters(parse(["--all-projects", "--session", "ab"]))["project"] is None


def test_the_scope_line_names_what_was_read(home, monkeypatch, tmp_path):
    (tmp_path / "a" / "projects").mkdir(parents=True)
    monkeypatch.chdir(tmp_path)
    line = tx.scope_line(parse(["--since", "2026-12-01", "--session", "ab"]))
    assert "\n" not in line
    for part in ("1 profile", str(tmp_path), "2026-12-01", "session ab"):
        assert part in line
    assert "all projects" in tx.scope_line(parse(["--all-projects"]))
