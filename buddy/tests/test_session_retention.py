"""SessionStart coverage for pruning inactive Buddy state."""

import os
import subprocess
import sys
import time
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4

import pytest

from scripts import state
from scripts.hook_entry import run_session_start

PLUGIN_ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture
def project(tmp_path, monkeypatch):
    monkeypatch.setenv("HOME", str(tmp_path / "home"))
    monkeypatch.setenv("USERPROFILE", str(tmp_path / "home"))
    monkeypatch.setenv("BUDDY_HOME", str(tmp_path / "buddy-home"))
    monkeypatch.setenv("BUDDY_PREV_SID", "")
    root = tmp_path / "project"
    root.mkdir()
    subprocess.run(["git", "init", "-q", str(root)], check=True)
    return root


def make_session(project, *, name=None, days=31):
    session = project / ".buddy" / (name or str(uuid4()))
    session.mkdir(parents=True)
    activity = session / "narrative.jsonl"
    activity.write_text("session activity\n")
    modified = time.time() - days * 86400
    os.utime(activity, (modified, modified))
    os.utime(session, (modified, modified))
    return session


def start(project, session_id=None, source="startup"):
    event = {"cwd": str(project), "session_id": session_id or str(uuid4()), "source": source}
    assert run_session_start(event, PLUGIN_ROOT, os.getpid()) == 0


def test_session_start_prunes_expired_directories_from_project_root(project):
    stale = make_session(project)
    recent = make_session(project, days=29)
    subdir = project / "subdir"
    subdir.mkdir()

    start(subdir)

    assert not stale.exists()
    assert recent.is_dir()


def test_session_start_keeps_recent_activity_inside_an_old_directory(project):
    session = make_session(project)
    (session / "narrative.jsonl").touch()

    start(project)

    assert session.is_dir()


@pytest.mark.parametrize("same_process", [True, False])
def test_session_start_preserves_old_pid_mapping_only_if_live(project, monkeypatch, same_process):
    peer = make_session(project)
    monkeypatch.setattr(state, "_START_TIME_SUPPORTED", True)
    monkeypatch.setattr(state, "pid_started_at", lambda pid: "old")
    state.update_ppid_index(project, peer.name, os.getpid() + 100)
    monkeypatch.setattr(state, "pid_started_at", lambda pid: "old" if same_process else "reused")

    start(project)

    assert peer.is_dir() == same_process


@pytest.mark.parametrize("wait_result", [0, 258])
def test_session_start_checks_old_windows_pid_mapping(project, monkeypatch, wait_result):
    peer = make_session(project)
    pid = os.getpid() + 100
    closed = []
    monkeypatch.setitem(sys.modules, "_winapi", SimpleNamespace(
        SYNCHRONIZE=0x100000,
        WAIT_OBJECT_0=0,
        OpenProcess=lambda access, inherit, process_id: process_id,
        WaitForSingleObject=lambda handle, timeout: wait_result,
        CloseHandle=closed.append,
    ))
    monkeypatch.setattr(state, "_START_TIME_SUPPORTED", False)
    state.update_ppid_index(project, peer.name, pid)

    start(project)

    assert peer.is_dir() == (wait_result == 258)
    assert closed == [pid]


def test_session_start_preserves_git_tracked_state(project):
    tracked = make_session(project)
    subprocess.run(["git", "-C", str(project), "add", "-f", str(tracked)], check=True)

    start(project)

    assert (tracked / "narrative.jsonl").is_file()


def test_session_start_keeps_other_buddy_directories(project):
    memory = make_session(project, name="memory")

    start(project)

    assert (memory / "narrative.jsonl").is_file()


def test_session_start_keeps_symlinks(project, tmp_path):
    target = make_session(tmp_path)
    (project / ".buddy").mkdir()
    link = project / ".buddy" / target.name
    try:
        link.symlink_to(target, target_is_directory=True)
    except OSError:
        pytest.skip("Directory symlinks are unavailable")

    start(project)

    assert link.is_symlink()
    assert (target / "narrative.jsonl").is_file()


def test_session_start_keeps_the_old_session_being_resumed(project):
    resumed = make_session(project)
    payload = resumed / "summon-payload.md"
    payload.write_text("persisted session payload")
    expired_at = time.time() - 31 * 86400
    os.utime(payload, (expired_at, expired_at))
    os.utime(resumed, (expired_at, expired_at))

    start(project, resumed.name, source="resume")

    assert (resumed / "state.json").is_file()
    assert payload.read_text() == "persisted session payload"
