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


def test_post_tool_use_entry_point_records_the_active_plan(tmp_path, monkeypatch):
    """hook_entry.run_post_tool_use calls track_active_plan: a plan edit that matches the
    default plan globs is written to active_plan.json by the real post-tool-use path."""
    from scripts.hook_entry import run_post_tool_use

    profile = tmp_path / "profile"
    profile.mkdir()  # no buddy-plan-globs marker: the default globs apply
    monkeypatch.setenv("BUDDY_HOOK_PROFILE_DIR", str(profile))
    project = tmp_path / "proj"
    (project / ".git").mkdir(parents=True)
    (project / "docs" / "superpowers" / "plans").mkdir(parents=True)
    event = {
        "session_id": "sess-pt",
        "cwd": str(project),
        "tool_name": "Edit",
        "tool_input": {"file_path": str(project / "docs" / "superpowers" / "plans" / "p.md")},
    }

    assert run_post_tool_use(event, Path(__file__).parent.parent, 1) == 0

    plan = load_active_plan(project / ".buddy" / "sess-pt")
    assert plan is not None
    assert plan["path"] == "docs/superpowers/plans/p.md"
