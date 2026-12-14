"""track_active_plan: a plan or spec file touched by a tool call becomes the session's active plan."""
from pathlib import Path

from scripts.hook_helpers import track_active_plan
from scripts.state import load_active_plan


def test_writes_active_plan_on_plan_touch(tmp_path):
    (tmp_path / "docs" / "superpowers" / "plans").mkdir(parents=True)
    session_dir = tmp_path / ".buddy" / "sess-123"
    event = {
        "tool_name": "Edit",
        "tool_input": {
            "file_path": str(tmp_path / "docs" / "superpowers" / "plans" / "foo.md"),
        },
        "session_id": "sess-123",
    }

    track_active_plan(event, session_dir, tmp_path)

    plan = load_active_plan(session_dir)
    assert plan is not None
    assert plan["path"] == "docs/superpowers/plans/foo.md"
    assert plan["source"] == "auto"


def test_no_active_plan_for_non_plan_files(tmp_path):
    session_dir = tmp_path / ".buddy" / "sess-123"
    event = {
        "tool_name": "Edit",
        "tool_input": {"file_path": str(tmp_path / "scripts" / "state.py")},
        "session_id": "sess-123",
    }

    track_active_plan(event, session_dir, tmp_path)

    assert load_active_plan(session_dir) is None
    assert not (session_dir / "narrative.jsonl").exists()


def test_silent_on_failure():
    """Must not raise even with bad inputs."""
    track_active_plan({}, Path("/dev/null/impossible"), Path("/tmp"))
