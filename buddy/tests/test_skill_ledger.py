"""Tests for skill_ledger.py — transcript scan, ledger upsert."""
import json
import shutil
from pathlib import Path

import pytest

from scripts.buddy_paths import event_project_dir
from scripts.skill_ledger import (
    ledger_path,
    load_ledger,
    loaded_skills,
    scan_from_event,
    scan_transcript,
)
from scripts.statusline import parse_stdin_session


@pytest.fixture(autouse=True)
def _project_ends_at_tmp_path(tmp_path):
    """A marker, so that the root is right also when the temporary folder lies inside a project."""
    (tmp_path / ".git").mkdir(exist_ok=True)


def _tool_use_line(skill: str) -> str:
    return json.dumps({
        "type": "assistant",
        "message": {"content": [
            {"type": "tool_use", "name": "Skill", "input": {"skill": skill}},
        ]},
    })


def _command_line(command: str) -> str:
    return json.dumps({
        "type": "user",
        "message": {"content": f"<command-name>{command}</command-name> rest"},
    })


def _write_transcript(path: Path, lines: list[str]) -> None:
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def test_skill_tool_use_recorded(tmp_path):
    transcript = tmp_path / "t.jsonl"
    ledger_file = tmp_path / "ledger.json"
    _write_transcript(transcript, [_tool_use_line("codescout-companion:reconnaissance")])

    scan_transcript(transcript, ledger_file)
    assert list(load_ledger(ledger_file)["skills"]) == ["codescout-companion:reconnaissance"]


def _codex_skill_row(skill: str, *, source="skills"):
    return {
        "timestamp": "1970-01-01T00:00:42Z",
        "type": "response_item",
        "payload": {
            "type": "message",
            "role": "user",
            "content": [{
                "type": "input_text",
                "text": f"<skill>\n<name>{skill}</name>\n<path>skills/demo/SKILL.md</path>\nContent café\n</skill>",
            }],
            "internal_chat_message_metadata_passthrough": {
                "content_item_kinds": ["skills.selected_skill_instructions"],
                "content_item_metadata": [{"provenance": {"type": source}}],
            },
        },
    }


def test_codex_scan_matches_skill_metadata_to_its_content_block(tmp_path):
    transcript = tmp_path / "rollout.jsonl"
    ledger_file = tmp_path / "ledger.json"
    native = _codex_skill_row("codescout-companion:reconnaissance")
    native["payload"]["content"].insert(
        0, _codex_skill_row("copied")["payload"]["content"][0]
    )
    metadata = native["payload"]["internal_chat_message_metadata_passthrough"]
    metadata["content_item_kinds"].insert(0, "host_skills.instructions")
    metadata["content_item_metadata"].insert(0, {"provenance": {"type": "skills"}})
    _write_transcript(transcript, [json.dumps(native, ensure_ascii=False)])

    scan_transcript(transcript, ledger_file)
    assert list(load_ledger(ledger_file)["skills"]) == ["codescout-companion:reconnaissance"]


def test_codex_scan_ignores_replayed_and_foreign_rows(tmp_path):
    transcript = tmp_path / "rollout.jsonl"
    ledger_file = tmp_path / "ledger.json"
    compacted = {
        "type": "compacted",
        "payload": {"replacement_history": [_codex_skill_row("a:replayed")["payload"]]},
    }
    _write_transcript(transcript, [
        json.dumps(compacted),
        json.dumps(_codex_skill_row("a:not-from-skills", source="user")),
        json.dumps(_codex_skill_row("buddy:source-command-status")),
        json.dumps(_codex_skill_row("a:native")),
    ])
    scan_transcript(transcript, ledger_file)
    assert list(load_ledger(ledger_file)["skills"]) == ["a:native"]


def _codex_call(text: str, kind="custom_tool_call"):
    return json.dumps({"type": "response_item", "payload": {"type": kind, "name": "exec", "input": text}})


def test_codex_scan_records_a_skill_the_agent_opens_by_itself(tmp_path):
    # Of 45 local rollouts 0 mention a skill and 5 open one like this (2026-12-27).
    cache = "/home/u/.codex/plugins/cache/market"
    transcript = tmp_path / "rollout.jsonl"
    ledger_file = tmp_path / "ledger.json"
    output = {"type": "response_item", "payload": {
        "type": "custom_tool_call_output", "output": f"{cache}/listed/1.0.0/skills/only-listed/SKILL.md"}}
    _write_transcript(transcript, [
        _codex_call(f'await tools.exec_command({{cmd:"cat {cache}/codescout-companion/1.29.0/skills/reconnaissance/SKILL.md"}})'),
        _codex_call(f"cat {cache}/buddy/0.14.0/skills/prompt-hamsa/SKILL.md"),
        _codex_call("git diff -- /work/claude-plugins/codescout-companion/skills/box-layout/SKILL.md"),
        json.dumps(output),
    ])
    scan_transcript(transcript, ledger_file)
    assert list(load_ledger(ledger_file)["skills"]) == ["codescout-companion:reconnaissance"]


def test_a_skill_the_user_attaches_in_opencode_is_recorded(tmp_path):
    event = {"cwd": str(tmp_path), "session_id": "s", "prompt": '<skill_content name="reconnaissance">\nbody\n</skill_content>\ngo'}
    scan_from_event(event)
    assert loaded_skills(tmp_path, "s") == ["reconnaissance"]
    scan_from_event({**event, "session_id": "t", "transcript_path": str(tmp_path / "none.jsonl")})
    assert loaded_skills(tmp_path, "t") == [], "a harness with a transcript is read from it"


def test_tool_use_buddy_skills_excluded(tmp_path):
    transcript = tmp_path / "t.jsonl"
    ledger_file = tmp_path / "ledger.json"
    _write_transcript(transcript, [
        _tool_use_line("buddy:summon"),
        _tool_use_line("buddy:prompt-hamsa"),
        _tool_use_line("a:b"),
    ])
    scan_transcript(transcript, ledger_file)
    assert list(load_ledger(ledger_file)["skills"]) == ["a:b"]


def test_compact_summary_and_meta_lines_skipped(tmp_path):
    transcript = tmp_path / "t.jsonl"
    ledger_file = tmp_path / "ledger.json"
    summary = json.loads(_command_line("/x:y"))
    summary["isCompactSummary"] = True
    meta = json.loads(_tool_use_line("a:b"))
    meta["isMeta"] = True
    other_type = json.loads(_tool_use_line("c:d"))
    other_type["type"] = "summary"
    _write_transcript(transcript, [
        json.dumps(summary), json.dumps(meta), json.dumps(other_type),
    ])
    scan_transcript(transcript, ledger_file)
    assert load_ledger(ledger_file)["skills"] == {}


def test_offset_persists_no_rescan(tmp_path):
    transcript = tmp_path / "t.jsonl"
    ledger_file = tmp_path / "ledger.json"
    _write_transcript(transcript, [_tool_use_line("a:b")])
    scan_transcript(transcript, ledger_file)
    offset = load_ledger(ledger_file)["transcript_offset"]
    assert offset == transcript.stat().st_size

    # the bytes before the offset are not read again: only the appended load is new
    text = transcript.read_text(encoding="utf-8").replace("a:b", "x:y")
    transcript.write_text(text + _tool_use_line("c:d") + "\n", encoding="utf-8")
    scan_transcript(transcript, ledger_file)
    assert list(load_ledger(ledger_file)["skills"]) == ["a:b", "c:d"]


def test_a_ledger_that_holds_counts_still_reads(tmp_path):
    path = ledger_path(tmp_path, "sid-1")
    path.parent.mkdir(parents=True)
    path.write_text('{"skills": {"a:b": {"first_ts": 1, "count": 2}}}', encoding="utf-8")
    transcript = tmp_path / "t.jsonl"
    _write_transcript(transcript, [_tool_use_line("a:b"), _tool_use_line("c:d")])
    scan_transcript(transcript, path)
    assert loaded_skills(tmp_path, "sid-1") == ["a:b", "c:d"]


def test_rotation_resets_offset(tmp_path):
    transcript = tmp_path / "t.jsonl"
    ledger_file = tmp_path / "ledger.json"
    _write_transcript(transcript, [_tool_use_line("a:b"), _tool_use_line("c:d")])
    scan_transcript(transcript, ledger_file)

    # transcript rewritten shorter (compact) — offset > size triggers rescan
    _write_transcript(transcript, [_tool_use_line("e:f")])
    scan_transcript(transcript, ledger_file)
    assert "e:f" in load_ledger(ledger_file)["skills"]


def test_command_name_detection_excludes_buddy(tmp_path):
    transcript = tmp_path / "t.jsonl"
    ledger_file = tmp_path / "ledger.json"
    _write_transcript(transcript, [
        _command_line("/codescout-companion:reconnaissance"),
        _command_line("/buddy:summon"),
        _command_line("/compact"),  # no colon → not skill-shaped
    ])

    scan_transcript(transcript, ledger_file)
    skills = load_ledger(ledger_file)["skills"]
    assert list(skills) == ["codescout-companion:reconnaissance"]


def test_malformed_lines_ignored(tmp_path):
    transcript = tmp_path / "t.jsonl"
    ledger_file = tmp_path / "ledger.json"
    _write_transcript(transcript, ['not json {', _tool_use_line("a:b")])

    scan_transcript(transcript, ledger_file)
    assert list(load_ledger(ledger_file)["skills"]) == ["a:b"]


def test_missing_transcript_is_silent(tmp_path):
    scan_transcript(tmp_path / "absent.jsonl", tmp_path / "l.json")
    assert not (tmp_path / "l.json").exists()


def test_scan_from_event_end_to_end(tmp_path):
    transcript = tmp_path / "t.jsonl"
    _write_transcript(transcript, [_tool_use_line("x:y")])
    event = {
        "transcript_path": str(transcript),
        "cwd": str(tmp_path),
        "session_id": "sid-1",
        "timestamp": 5,
    }
    scan_from_event(event)
    assert loaded_skills(tmp_path, "sid-1") == ["x:y"]
    assert ledger_path(tmp_path, "sid-1").is_file()


def test_scan_from_event_missing_fields_silent():
    scan_from_event({})


# --- worktree residue: writer must not resurrect a deleted root, and the
# writer and the statusline reader must resolve the same directory ---------


def test_scan_from_event_does_not_recreate_a_deleted_root(tmp_path):
    root = tmp_path / "wt"
    root.mkdir()
    transcript = tmp_path / "t.jsonl"
    _write_transcript(transcript, [_tool_use_line("x:y")])
    shutil.rmtree(root)  # the worktree was removed while the session lives on
    event = {
        "transcript_path": str(transcript),
        "cwd": str(root),
        "session_id": "sid-1",
        "timestamp": 5,
    }
    scan_from_event(event)
    assert not root.exists(), "the writer recreated a deleted project root"


def test_writer_and_statusline_resolve_the_same_root(tmp_path):
    # workspace.current_dir and cwd disagree: both sides must pick current_dir.
    ws, other = tmp_path / "ws", tmp_path / "other"
    for project in (ws, other):
        (project / ".git").mkdir(parents=True)
    transcript = tmp_path / "t.jsonl"
    _write_transcript(transcript, [_tool_use_line("x:y")])
    payload = {
        "transcript_path": str(transcript),
        "session_id": "sid-1",
        "workspace": {"current_dir": str(ws)},
        "cwd": str(other),
        "timestamp": 5,
    }
    assert event_project_dir(payload) == str(ws)
    scan_from_event(payload)
    assert not (other / ".buddy").exists()
    sid, root = parse_stdin_session(json.dumps(payload))
    assert (sid, root) == ("sid-1", ws)
    assert loaded_skills(root, sid) == ["x:y"]


def test_event_project_dir_falls_back_to_cwd():
    assert event_project_dir({"cwd": "/a"}) == "/a"
    assert event_project_dir({"workspace": None, "cwd": "/a"}) == "/a"
    assert event_project_dir({"workspace": {"current_dir": ""}, "cwd": "/a"}) == "/a"
    assert event_project_dir({}) is None


def test_an_absent_or_corrupt_ledger_reads_as_empty(tmp_path):
    empty = {"version": 1, "transcript_offset": 0, "skills": {}}
    corrupt = tmp_path / "corrupt.json"
    corrupt.write_text("{not json", encoding="utf-8")
    assert load_ledger(tmp_path / "absent.json") == empty
    assert load_ledger(corrupt) == empty


def test_a_repeated_load_hands_the_model_nothing(tmp_path, capsys):
    """A skill may be loaded again, for example after a compaction: no hook text argues against it."""
    from scripts.hook_entry import run_user_prompt_submit
    transcript = tmp_path / "t.jsonl"
    event = {
        "transcript_path": str(transcript), "cwd": str(tmp_path), "session_id": "sid-1",
        "prompt": "go on", "timestamp": 5,
    }
    _write_transcript(transcript, [_tool_use_line("a:b")])
    run_user_prompt_submit(event, tmp_path, 1)
    with open(transcript, "a", encoding="utf-8") as f:
        f.write(_tool_use_line("a:b") + "\n")
    run_user_prompt_submit(event, tmp_path, 1)

    assert loaded_skills(tmp_path, "sid-1") == ["a:b"]  # both prompts were scanned
    assert capsys.readouterr().out == ""
