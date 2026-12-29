"""Tests for `tx.py`, the reader of the transcripts box. Made-up transcripts only."""
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import pytest

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import tx  # noqa: E402

T = "2026-12-20T10:00:%02d.000Z"


def line(record):
    """A record as Claude Code writes it: compact, raw UTF-8, and half an emoji as an escape."""
    text = json.dumps(record, separators=(",", ":"), ensure_ascii=False)
    return re.sub("[\ud800-\udfff]", lambda half: f"\\u{ord(half[0]):x}", text)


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
        path.write_text("".join(line(r) + "\n" for r in rows) + raw_tail, encoding="utf-8")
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
    assert [r["uuid"] for r in tx.records()] == ["u1", "u2"]


def test_a_copy_that_goes_on_gives_the_result_to_a_call_that_was_open(home):
    call = said("u1", "m1", [use("t1", "Bash")])
    home.write("a", "s1", [call])
    home.write("b", "s1", [call, result("u2", "t1", "late")])
    assert [c.result for c in tx.tool_calls()] == ["late"]


def forked(record, origin):
    """The copy that a fork writes of a turn: the same uuid, its own session id, and where it came from."""
    return {**record, "sessionId": "s2", "forkedFrom": {"sessionId": origin, "messageUuid": record["uuid"]}}


def test_a_fork_counts_only_its_own_turns_also_when_it_is_read_first(home):
    shared = [said("u1", "m1", [])]
    home.write("a", "s2", [forked(r, "s1") for r in shared] + [said("u3", "m3", [], session="s2")])
    home.write("a", "s1", shared + [said("u2", "m2", [])])
    assert sorted((m.id, m.session) for m in tx.messages()) == [("m1", "s1"), ("m2", "s1"), ("m3", "s2")]
    assert [m.id for m in tx.messages(session="s2")] == ["m3"]
    assert sorted(m.id for m in tx.messages(session="s1")) == ["m1", "m2"]


def test_a_fork_subagent_does_not_take_the_call_that_started_it(home):
    home.write("a", "s1", [said("u8", "m1", [use("t1", "Agent")]), result("u9", "t1", blocks("Fork started — go"))], agent="agent-7")
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Agent")]), result("u2", "t1", "the answer")])
    assert [(c.agent, c.result) for c in tx.tool_calls()] == [(None, "the answer")]
    assert [m.agent for m in tx.messages()] == [None]


def test_the_placeholder_of_a_nested_fork_leaves_the_call_open(home):
    home.write("a", "s1", [said("u8", "m1", [use("t1", "Agent")]), result("u9", "t1", "Fork started — go")], agent="agent-7")
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Agent")]), result("u2", "t1", "the answer")], agent="agent-8")
    assert [c.result for c in tx.tool_calls()] == ["the answer"]


@pytest.mark.parametrize("content, flag, want", [
    ("Exit code 1", True, "exit"),                                          # Claude Code's own Bash marks it
    ("Exit code 127\nno such command", True, "exit"),
    ("<tool_use_error>Exit code 1</tool_use_error>", True, "tool_error"),
    (blocks('{"exit_code": 2}'), True, "tool_error"),                       # the mark of the harness wins
    (blocks("NOT DONE — no such box"), None, "refused"),
    ("NOT SHOWN — no such box", None, "refused"),
    (blocks('{"ok": false, "error": "bad"}'), None, "refused"),
    (blocks('{"success": false}'), None, "refused"),
    (blocks('{"exit_code": 2, "stdout": "NOT DONE — x"}'), None, "refused"),  # codescout box in a shell
    (blocks('{"exit_code": 0, "stdout": "NOT SHOWN — x"}'), None, "refused"),  # the same, through a pipe
    (blocks('{"exit_code": 2, "stderr": "boom"}'), None, "exit"),
    (blocks('\n {"exit_code": -9}'), None, "exit"),
    ('{"exit_code": 3}', None, "exit"),
    (blocks('{"exit_code": null, "timed_out": true}'), None, "timeout"),
    (blocks('{"exit_code": 0, "stdout": "it says NOT DONE"}'), None, None),
    (blocks('{"ok": null}'), None, None),
    (blocks("{ not json"), None, None),
    (blocks('{"exit_code": 1, "stdout": "NOT DONE — x"}\n[note] more'), None, "refused"),  # text after the JSON
    (blocks('{"exit_code": 4}\n[note] more'), None, "exit"),
    (blocks("fine"), False, None),
    ([], None, None),
])
def test_failure_class(home, content, flag, want):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "x")]), result("u2", "t1", content, flag)])
    assert [c.failure for c in tx.tool_calls()] == [want]


def test_a_call_with_no_result_has_no_failure(home):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "x")])])
    assert [(c.result, c.failure) for c in tx.tool_calls()] == [(None, None)]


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


def test_a_broken_line_or_byte_does_not_end_the_file(home):
    path = home.write("a", "s1", [said("u1", "m1", [])])
    more = json.dumps(said("u2", "m2", [])).encode()
    path.write_bytes(path.read_bytes() + b'{"uuid": broken\n["uuid"]\n{"uuid": null}\n{"x": "\xff "uuid"}\n' + more + b"\n")
    assert [r["uuid"] for r in tx.records()] == ["u1", "u2"]


def test_half_an_emoji_becomes_a_question_mark_and_a_whole_one_stays(home):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash", command="x \ud83d")]), result("r1", "t1", "\udca5 \U0001f4a5 é")])
    call, = tx.tool_calls()
    assert (call.input["command"], call.result) == ("x ?", "? \U0001f4a5 é")


def test_a_command_that_left_the_project_keeps_its_result(home):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash")]), result("u2", "t1", "Exit code 1", True, cwd="/tmp"),
                           said("u3", "m2", [use("t2", "Bash")], cwd="/tmp"), result("u4", "t2", "x", cwd="/w/app")])
    assert [(c.id, c.failure) for c in tx.tool_calls(project="/w/app")] == [("t1", "exit")]


@pytest.mark.parametrize("read", [tx.records, tx.messages, tx.tool_calls, tx.prompts])
def test_every_reader_takes_every_filter(home, read):
    def rows(n, session, cwd, second):
        where = {"session": session, "cwd": cwd, "second": second}
        return [said(f"a{n}", f"m{n}", [use(f"t{n}", "Bash")], **where), row(f"p{n}", "user", {"content": "hi"}, **where)]
    home.write("a", "s1", rows(1, "s1", "/w/app", 30) + rows(2, "x-s1", "/w/app", 30) + rows(3, "s1", "/w/other", 30) + rows(4, "s1", "/w/app", 1))
    home.write("a", "s0", [{k: v for k, v in r.items() if k != "timestamp"} for r in rows(5, "s1", "/w/app", 0)])
    since = datetime(2026, 12, 20, 10, 0, 30, tzinfo=timezone.utc)  # equal to the time of the rows that stay
    got = list(read(since=since, project="/w/app/", session="s1"))
    assert len(got) == (2 if read is tx.records else 1)
    if read is not tx.records:
        assert (got[0].session, got[0].project, got[0].time) == ("s1", "/w/app", since)


def test_a_relative_project_is_the_folder_it_names(home, monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    home.write("a", "s1", [said("u1", "m1", [], cwd=str(tmp_path))])
    assert len(list(tx.records(project="."))) == 1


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
    assert [(m.session, m.agent) for m in tx.messages()] == [("s1", None), ("s1", "agent-7")]  # the main conversation first
    assert [c.agent for c in tx.tool_calls()] == ["agent-7"]


def test_human_prompts(home):
    home.write("a", "s1", [
        row("u1", "user", {"content": "do it"}, origin={"kind": "human"}),
        row("u2", "user", {"content": "<task-notification>"}, origin={"kind": "task-notification"}),
        row("u3", "user", {"content": blocks("from", "blocks")}),
        result("u4", "t1", "not a prompt"),
    ])
    assert [(p.text, p.human) for p in tx.prompts()] == [("do it", True), ("<task-notification>", False), ("from\nblocks", False)]


def test_a_prompt_typed_while_the_agent_works_is_a_prompt(home):
    def queued(uuid, kind, text):
        return {**row(uuid, "attachment", None), "attachment": {"type": "queued_command", "prompt": text, "origin": {"kind": kind}}}
    home.write("a", "s1", [queued("u1", "human", "no, stop"), queued("u2", "task-notification", "job done"),
                           {**row("u3", "attachment", None), "attachment": {"type": "other", "prompt": "no", "about": "queued_command"}}])
    assert [(p.text, p.human) for p in tx.prompts()] == [("no, stop", True), ("job done", False)]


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


def test_tx_profiles_reads_a_tilde(user_home, monkeypatch):
    (user_home / "p" / "projects").mkdir(parents=True)
    monkeypatch.setenv("TX_PROFILES", "~/p")
    assert tx.profiles() == [user_home / "p"]


def test_no_profile_gives_no_record(user_home):
    assert tx.profiles() == [] and list(tx.records()) == []


@pytest.mark.parametrize("text, hours", [("7d", 168), ("24h", 24)])
def test_parse_since_counts_back(text, hours):
    back = datetime.now(timezone.utc) - tx.parse_since(text)
    assert abs(back.total_seconds() - hours * 3600) < 5


def test_parse_since_reads_a_date_as_utc():
    assert tx.parse_since("2026-12-01") == datetime(2026, 12, 1, tzinfo=timezone.utc)


def test_parse_since_keeps_the_zone_and_reads_z():
    assert tx.parse_since("2026-12-01T10:00:00+02:00") == tx.parse_since("2026-12-01T08:00:00Z")


def test_no_time_is_parsed_with_a_z_suffix():
    """Python 3.10 refuses the Z that every record carries; the reader must not hand it over."""
    seen = []

    class Strict(datetime):
        @classmethod
        def fromisoformat(cls, text):
            seen.append(text)
            return datetime.fromisoformat(text)

    old, tx.datetime = tx.datetime, Strict
    try:
        assert tx._time({"timestamp": "2026-12-01T08:00:00.000Z"}).hour == 8
        tx.parse_since("2026-12-01T08:00:00Z")
    finally:
        tx.datetime = old
    assert len(seen) == 2 and not any(text.endswith("Z") for text in seen)


@pytest.mark.parametrize("text", ["yesterday", "", "7", "7w", "9999999999d", "2026-99-01"])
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
    assert got["project"] == [str(tmp_path)] and got["session"] is None
    assert abs((datetime.now(timezone.utc) - got["since"]).total_seconds() - 7 * 86400) < 5


def test_the_default_project_is_the_top_of_the_repository(home, monkeypatch, tmp_path):
    import subprocess
    subprocess.run(["git", "init", "-q", str(tmp_path)], check=True)
    (tmp_path / "deep").mkdir()
    monkeypatch.chdir(tmp_path / "deep")
    assert tx.filters(parse([]))["project"] == [str(tmp_path)]


def test_a_linked_worktree_and_the_main_folder_are_one_repository(home, monkeypatch, tmp_path):
    import subprocess
    main, linked = tmp_path / "main", tmp_path / "linked"
    git = ["git", "-C", str(main), "-c", "user.name=x", "-c", "user.email=x@example.com"]
    subprocess.run(["git", "init", "-q", str(main)], check=True)
    subprocess.run([*git, "commit", "-q", "--allow-empty", "-m", "x"], check=True)
    subprocess.run([*git, "worktree", "add", "-q", str(linked)], check=True)
    home.write("a", "s1", [said("u1", "m1", [], cwd=str(main / "src")), said("u2", "m2", [], cwd=str(linked)),
                           said("u3", "m3", [], cwd=str(tmp_path / "main-old"))])
    for folder in (main, linked):
        monkeypatch.chdir(folder)
        args = parse(["--since", "2026-12-01"])
        assert [m.id for m in tx.messages(**tx.filters(args))] == ["m1", "m2"]
        assert f"{folder} and 1 other worktree," in tx.scope_line(args)


def test_all_projects_drops_the_project_filter(home):
    assert tx.filters(parse(["--all-projects", "--session", "ab"])) | {"since": 0} == {"since": 0, "until": None, "project": None, "session": "ab"}


def test_the_scope_line_names_what_was_read(home, monkeypatch, tmp_path):
    (tmp_path / "a" / "projects").mkdir(parents=True)
    monkeypatch.chdir(tmp_path)
    line = tx.scope_line(parse(["--since", "2026-12-01", "--until", "2026-12-02"]))
    assert "\n" not in line
    for part in ("Claude Code", "1 profile", str(tmp_path), "since 2026-12-01", "until 2026-12-02", "UTC"):
        assert part in line
    assert "session ab, times" in tx.scope_line(parse(["--session", "ab"]))
    assert "session ab, since 24h" in tx.scope_line(parse(["--session", "ab", "--since", "24h"]))
    assert "all projects" in tx.scope_line(parse(["--all-projects"]))


def when(text):
    return tx.parse_since(text)


def ids(found):
    return [item.id for item in found]


def test_until_is_the_end_of_the_window_and_is_not_in_it(home):
    home.write("a", "s1", [said(f"u{i}", f"m{i}", [use(f"t{i}", "Bash")], second=i) for i in range(4)])
    window = {"since": when("2026-12-20T10:00:01"), "until": when("2026-12-20T10:00:03")}
    assert ids(tx.tool_calls(**window)) == ["t1", "t2"]
    assert ids(tx.events(**window)) == ["t1", "t2"]
    assert [m.id for m in tx.messages(**window)] == ["m1", "m2"]


def test_a_result_that_comes_after_until_still_belongs_to_its_call(home):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash")], second=1), result("u2", "t1", "Exit code 1", True, second=9)])
    [call] = tx.tool_calls(until=when("2026-12-20T10:00:05"))
    assert (call.result, call.failure) == ("Exit code 1", "exit")


def test_a_named_session_opens_only_its_own_files(home):
    home.write("a", "abc1", [said("u1", "m1", blocks("x"), session="abc1")])
    home.write("b", "abc1", [said("u1", "m1", blocks("x"), session="abc1")])
    home.write("a", "abc1", [said("u2", "m2", blocks("y"), session="abc1")], agent="agent-7")
    home.write("a", "other", [said("u3", "m3", blocks("z"), session="other")])
    assert sorted(path.stem for path in tx.files(session="abc")) == ["abc1", "abc1", "agent-7"]
    assert [path.stem for path in tx.files(session="agent-7")] == ["agent-7"]


@pytest.mark.parametrize("text", ['say "hi"', 'say "é"', "é", "a\\b", "x\ny"])
def test_contains_is_the_text_and_not_its_json(home, text):
    home.write("a", "s1", [said("u1", "m1", blocks(f"1 {text} 2")), said("u2", "m2", blocks("none"))])
    assert [event.id for event in tx.events(contains=text)] == ["u1"]


def test_contains_of_tool_calls_is_about_the_call_and_keeps_its_result(home):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash", command="needle"), use("t2", "Bash", command="ls")]),
                           result("u2", "t1", "found"), result("u3", "t2", "needle")])
    assert [(call.id, call.result) for call in tx.tool_calls(contains="needle")] == [("t1", "found")]


def test_records_keeps_the_line_with_no_uuid_out_until_it_is_asked_for(home):
    line = {"type": "mode", "mode": "auto"}
    rows = [said("u1", "m1", blocks("x")), line, line]
    home.write("a", "s1", rows)
    home.write("b", "s1", rows + [line])  # a copy that went on
    assert [record["type"] for record in tx.records()] == ["assistant"]
    assert sum(record["type"] == "mode" for record in tx.records(bookkeeping=True)) == 3


def test_records_adds_where_each_came_from(home):
    home.write("a", "s1", [said("u1", "m1", blocks("x"), second=3)], agent="agent-7")
    [record] = tx.records()
    assert (record["_session"], record["_agent"], record["_time"].second) == ("s1", "agent-7", 3)
    assert record["_path"].endswith("agent-7.jsonl")


def test_events_gives_every_part_once_with_the_tool_of_a_result(home):
    rows = [row("u1", "user", {"content": "go"}, second=1, origin={"kind": "human"}), said("u2", "m1", blocks("ok"), second=2),
            said("u3", "m1", [use("t1", "Bash", command="ls")], second=3), result("u4", "t1", "Exit code 2", True, second=4)]
    home.write("a", "s1", rows)
    home.write("b", "s1", rows)
    assert [(e.kind, e.text, e.name, e.failure) for e in tx.events()] == [
        ("human", "go", "", None), ("said", "ok", "", None), ("call", "command: ls", "Bash", None),
        ("result", "Exit code 2", "Bash", "exit")]


def test_half_an_emoji_can_be_printed(home):
    path = home.write("a", "s1", [])
    home.write("a", "s1", [], raw_tail=json.dumps(said("u1", "m1", blocks("cut \ud83d"))) + "\n")
    [event] = tx.events()
    assert event.text.encode("utf-8").startswith(b"cut ")


def test_a_named_session_is_read_whole_in_any_project(home):
    found = tx.filters(parse(["--session", "ab"]))
    assert found["since"] is None and found["project"] is None
    assert tx.filters(parse([]))["since"] is not None
    assert tx.filters(parse(["--session", "ab", "--since", "24h"]))["since"] is not None


def test_a_prompt_that_the_harness_copied_into_subagents_counts_once(home):
    home.write("a", "s1", [row("u1", "user", {"content": "go"}, second=1, origin={"kind": "human"}),
                           row("u2", "user", {"content": "go"}, second=2, origin={"kind": "human"})])
    copy = {"type": "queued_command", "prompt": "go", "origin": {"kind": "unclassified"}}
    home.write("a", "s1", [row("u3", "attachment", None, second=1, attachment=copy)], agent="agent-7")
    assert [(p.human, p.agent, p.time.second) for p in tx.prompts()] == [(True, None, 1), (True, None, 2)]
    assert [(e.kind, e.agent, e.time.second) for e in tx.events()] == [("human", None, 1), ("human", None, 2)]


def test_events_keeps_a_queued_prompt_and_the_text_beside_a_result(home):
    queued = {"type": "queued_command", "prompt": "wait", "origin": {"kind": "human"}}
    both = result("u2", "t1", "fine")
    both["message"]["content"].append({"type": "text", "text": "and this"})
    home.write("a", "s1", [row("u1", "attachment", None, attachment=queued), both])
    assert [(e.kind, e.text) for e in tx.events()] == [("human", "wait"), ("prompt", "and this"), ("result", "fine")]


def test_events_counts_a_call_that_a_fork_subagent_repeats_once_and_skips_its_placeholder(home):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Agent")], second=1), result("u2", "t1", "answer", second=9)])
    home.write("a", "s1", [said("u3", "m1", [use("t1", "Agent")], second=1), result("u4", "t1", "Fork started: x", second=2)], agent="agent-7")
    assert [(e.kind, e.text, e.agent) for e in tx.events()] == [("call", "", None), ("result", "answer", None)]


def test_a_result_written_twice_counts_once(home):
    home.write("a", "s1", [result("u1", "t1", "x"), result("u2", "t1", "x")])
    assert len(list(tx.events())) == 1


@pytest.mark.parametrize("where", [{"contains": "found"}, {"since": tx.parse_since("2026-12-20T10:00:05")}])
def test_a_result_has_the_name_of_a_call_that_the_filter_left_out(home, where):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Bash", command="ls")], second=1), result("u2", "t1", "found", second=9)])
    assert [(e.kind, e.name) for e in tx.events(**where)] == [("result", "Bash")]


def test_equal_lines_of_bookkeeping_in_two_sessions_are_two(home):
    for sid in ("s1", "s2"):
        home.write("a", sid, [{"type": "mode", "mode": "auto"}])
    assert len(list(tx.records(bookkeeping=True))) == 2


def test_until_drops_a_call_with_no_time(home):
    record = said("u1", "m1", [use("t1", "Bash")])
    del record["timestamp"]
    home.write("a", "s1", [record])
    assert len(list(tx.tool_calls())) == 1 and not list(tx.tool_calls(until=when("2026-12-21")))


@pytest.mark.parametrize("text", ['"subagent_type"', '"subagent_type": "Plan"', 'say "hi"'])
def test_contains_of_a_call_takes_its_json_and_the_text_of_a_value(home, text):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Agent", subagent_type="Plan", prompt='say "hi"')])])
    assert ids(tx.tool_calls(contains=text)) == ["t1"]


def test_an_id_that_no_file_has_reads_no_file(home):
    home.write("a", "s1", [said("u1", "m1", blocks("x"))])
    assert tx.files(session="zz") == []


def test_the_id_of_a_subagent_needs_no_prefix(home):
    home.write("a", "s1", [said("u1", "m1", blocks("main"))])
    home.write("a", "s1", [said("u2", "m2", blocks("sub"))], agent="agent-a7c")
    assert [e.text for e in tx.events(session="a7")] == ["sub"] == [e.text for e in tx.events(session="agent-a7")]


@pytest.mark.parametrize("pattern, want", [
    ("abc", "abc"), ("ab.cde", "cde"), ("a+bc", "bc"), ("^x$", "x"), ("a|b", None), (r"\d", None), ("ab?", None), ("a{0}", None), (".", None),
    ('"subagent_type": "general-purpose"', "general-purpose"), ("command: ls, x", "command"), ('commit -m "', "commit -m"), ("a\nbcd", "bcd")])
def test_literal_is_a_text_that_the_raw_line_must_hold(pattern, want):
    assert tx.literal(pattern) == want


@pytest.mark.parametrize("argv, want", [
    ([], "Read more with --since 30d or --all-projects."), (["--all-projects"], "Read more with --since 30d."),
    (["--session", "a"], "Check the id"), (["--session", "a", "--since", "2d"], "without --since and --until")])
def test_the_hint_after_nothing_found_reads_more_than_the_call(home, argv, want):
    assert want in tx.widen(parse(argv))


def test_days_keep_the_newest_and_stay_in_order(capsys):
    tx.print_counts({(f"2026-12-0{day}",): day for day in range(1, 5)}, 2)
    assert capsys.readouterr().out.splitlines()[:2] == ["3 2026-12-03", "4 2026-12-04"]


def test_the_placeholder_of_a_fork_that_still_runs_is_no_result(home):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Agent")]), result("u2", "t1", "Fork started: x")])
    assert [event.kind for event in tx.events()] == ["call"]
