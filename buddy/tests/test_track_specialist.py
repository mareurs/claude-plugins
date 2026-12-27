"""Tests for track_specialist.py — CLI helper for summon/dismiss state updates."""
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parent.parent / "scripts" / "track_specialist.py"


@pytest.fixture(autouse=True)
def _project_ends_at_tmp_path(tmp_path):
    """A marker, so that the root is right also when the temporary folder lies inside a project."""
    (tmp_path / ".git").mkdir(exist_ok=True)


def _run(args, *, cwd, env=None):
    e = os.environ.copy()
    e.pop("CLAUDE_PROJECT_DIR", None)
    e.pop("OPENCODE_SESSION_ID", None)  # set when the suite itself runs inside OpenCode
    if env:
        e.update(env)
    return subprocess.run(
        [sys.executable, str(SCRIPT), *args],
        cwd=str(cwd), env=e, capture_output=True, text=True,
    )


def _seed_session(tmp_path, sid="sid-x"):
    buddy = tmp_path / ".buddy"
    buddy.mkdir(parents=True)
    (buddy / ".current_session_id").write_text(sid)
    return sid


def test_summon_appends_specialist(tmp_path):
    sid = _seed_session(tmp_path)
    r = _run(["summon", "debugging-yeti"], cwd=tmp_path)
    assert r.returncode == 0, r.stderr
    state = json.loads((tmp_path / ".buddy" / sid / "state.json").read_text())
    assert state["active_specialists"] == ["debugging-yeti"]


def test_summon_is_idempotent(tmp_path):
    sid = _seed_session(tmp_path)
    _run(["summon", "debugging-yeti"], cwd=tmp_path)
    _run(["summon", "debugging-yeti"], cwd=tmp_path)
    state = json.loads((tmp_path / ".buddy" / sid / "state.json").read_text())
    assert state["active_specialists"] == ["debugging-yeti"]


def test_summon_multiple_specialists(tmp_path):
    sid = _seed_session(tmp_path)
    _run(["summon", "debugging-yeti"], cwd=tmp_path)
    _run(["summon", "prompt-hamsa"], cwd=tmp_path)
    state = json.loads((tmp_path / ".buddy" / sid / "state.json").read_text())
    assert state["active_specialists"] == ["debugging-yeti", "prompt-hamsa"]


def test_dismiss_specific_specialist(tmp_path):
    sid = _seed_session(tmp_path)
    _run(["summon", "debugging-yeti"], cwd=tmp_path)
    _run(["summon", "prompt-hamsa"], cwd=tmp_path)
    _run(["dismiss", "debugging-yeti"], cwd=tmp_path)
    state = json.loads((tmp_path / ".buddy" / sid / "state.json").read_text())
    assert state["active_specialists"] == ["prompt-hamsa"]


def test_dismiss_all(tmp_path):
    sid = _seed_session(tmp_path)
    _run(["summon", "debugging-yeti"], cwd=tmp_path)
    _run(["summon", "prompt-hamsa"], cwd=tmp_path)
    _run(["dismiss"], cwd=tmp_path)
    state = json.loads((tmp_path / ".buddy" / sid / "state.json").read_text())
    assert state["active_specialists"] == []


def test_dismiss_nonexistent_is_noop(tmp_path):
    sid = _seed_session(tmp_path)
    _run(["summon", "debugging-yeti"], cwd=tmp_path)
    r = _run(["dismiss", "prompt-hamsa"], cwd=tmp_path)
    assert r.returncode == 0
    state = json.loads((tmp_path / ".buddy" / sid / "state.json").read_text())
    assert state["active_specialists"] == ["debugging-yeti"]


def test_uses_claude_project_dir_env(tmp_path):
    """CLAUDE_PROJECT_DIR overrides cwd — covers the case where Bash tool
    runs in a subdir of the project."""
    sid = _seed_session(tmp_path)
    subdir = tmp_path / "deep" / "nested"
    subdir.mkdir(parents=True)
    r = _run(["summon", "debugging-yeti"], cwd=subdir,
             env={"CLAUDE_PROJECT_DIR": str(tmp_path)})
    assert r.returncode == 0, r.stderr
    state = json.loads((tmp_path / ".buddy" / sid / "state.json").read_text())
    assert state["active_specialists"] == ["debugging-yeti"]


def test_no_session_exits_zero_with_message(tmp_path):
    """No .buddy dir — silent no-op so failures never break user flow."""
    r = _run(["summon", "debugging-yeti"], cwd=tmp_path)
    assert r.returncode == 0


def test_requires_action_arg(tmp_path):
    r = _run([], cwd=tmp_path)
    assert r.returncode != 0



def test_status_returns_zero_when_active(tmp_path):
    sid = _seed_session(tmp_path, "sid1")
    _run(["summon", "debugging-yeti"], cwd=tmp_path)
    r = _run(["status", "debugging-yeti"], cwd=tmp_path)
    assert r.returncode == 0


def test_status_returns_one_when_inactive(tmp_path):
    sid = _seed_session(tmp_path, "sid1")
    r = _run(["status", "debugging-yeti"], cwd=tmp_path)
    assert r.returncode == 1


def test_status_returns_one_after_dismiss(tmp_path):
    sid = _seed_session(tmp_path, "sid1")
    _run(["summon", "debugging-yeti"], cwd=tmp_path)
    _run(["dismiss", "debugging-yeti"], cwd=tmp_path)
    r = _run(["status", "debugging-yeti"], cwd=tmp_path)
    assert r.returncode == 1


def test_status_returns_one_with_no_session(tmp_path):
    r = _run(["status", "debugging-yeti"], cwd=tmp_path)
    assert r.returncode == 1


def test_status_requires_directory_arg(tmp_path):
    r = _run(["status"], cwd=tmp_path)
    assert r.returncode != 0


def test_dismiss_acts_on_the_opencode_session_not_the_pointer(tmp_path):
    """OpenCode: session A runs /buddy-dismiss after session B prompted (the pointer names B).

    Both sessions have state dirs (SessionStart made them); the pointer names B.
    """
    _seed_session(tmp_path, "ses-b")
    for sid in ("ses-a", "ses-b"):
        (tmp_path / ".buddy" / sid).mkdir()
        r = _run(["summon", "debugging-yeti"], cwd=tmp_path, env={"OPENCODE_SESSION_ID": sid})
        assert r.returncode == 0, r.stderr
    r = _run(["dismiss", "debugging-yeti"], cwd=tmp_path, env={"OPENCODE_SESSION_ID": "ses-a"})
    assert r.returncode == 0, r.stderr
    a = json.loads((tmp_path / ".buddy" / "ses-a" / "state.json").read_text())
    b = json.loads((tmp_path / ".buddy" / "ses-b" / "state.json").read_text())
    assert a["active_specialists"] == []
    assert b["active_specialists"] == ["debugging-yeti"], "session B must be untouched"


def test_resolve_sid_takes_the_host_ancestor_over_the_last_writer_pointer(tmp_path, monkeypatch):
    """Claude Code: two sessions share the project and the pointer names the one that prompted
    last. The command's shell sits below its own host, whose by-ppid entry names the right one."""
    import os
    from scripts import state as state_mod
    from scripts import track_specialist as ts

    bdir = tmp_path / ".buddy"
    entry = bdir / "by-ppid" / "100"
    entry.mkdir(parents=True)
    (entry / "session_id").write_text("mine")
    (entry / "started_at").write_text("T")
    (bdir / ".current_session_id").write_text("peer")
    monkeypatch.delenv("OPENCODE_SESSION_ID", raising=False)
    monkeypatch.setattr(state_mod, "_parent_pid", lambda pid: {os.getppid(): 100}.get(pid))
    monkeypatch.setattr(state_mod, "pid_started_at", lambda pid: "T" if pid == 100 else None)

    assert ts._resolve_sid(tmp_path) == "mine"
