"""Cross-platform portability guards for the buddy Python layer.

Regression tests for the Windows-safety fixes across three modules:
- hook_helpers: import without fcntl, OS-specific detached-spawn kwargs, spawn
  via the running interpreter (not a literal "python3"), mutually-exclusive lock.
- state: `pid_started_at` returns None where start-time is unsupported (Windows),
  and the by-ppid resolver trusts the PPID mapping alone there while still
  requiring a start-time match on POSIX.
"""
import os
import subprocess
import sys
from pathlib import Path

import scripts.hook_helpers as hh

BUDDY_ROOT = Path(hh.__file__).parent.parent


def test_imports_without_fcntl():
    # Simulate Windows (no fcntl) in a clean interpreter; the module must still import.
    code = (
        "import sys; sys.modules['fcntl'] = None;"
        "import scripts.hook_helpers;"
        "import scripts.migrate_global as migration;"
        "assert migration.fcntl is None;"
        "print('ok')"
    )
    r = subprocess.run(
        [sys.executable, "-c", code],
        cwd=str(BUDDY_ROOT),
        env={**os.environ, "PYTHONPATH": str(BUDDY_ROOT)},
        capture_output=True,
        text=True,
    )
    assert r.returncode == 0, r.stderr
    assert "ok" in r.stdout


def test_spawn_detached_posix_uses_new_session(monkeypatch):
    captured = {}
    monkeypatch.setattr(hh.subprocess, "Popen", lambda a, **k: captured.update(kwargs=k))
    monkeypatch.setattr(hh.os, "name", "posix")
    hh._spawn_detached_worker(["x"], cwd="/", env={})
    assert captured["kwargs"].get("start_new_session") is True
    assert "creationflags" not in captured["kwargs"]


def test_spawn_detached_windows_uses_creationflags(monkeypatch):
    captured = {}
    monkeypatch.setattr(hh.subprocess, "Popen", lambda a, **k: captured.update(kwargs=k))
    monkeypatch.setattr(hh.os, "name", "nt")
    # These constants exist only on Windows; inject them so the nt branch runs on Linux CI.
    monkeypatch.setattr(hh.subprocess, "DETACHED_PROCESS", 0x8, raising=False)
    monkeypatch.setattr(hh.subprocess, "CREATE_NEW_PROCESS_GROUP", 0x200, raising=False)
    hh._spawn_detached_worker(["x"], cwd="/", env={})
    assert captured["kwargs"].get("creationflags") == (0x8 | 0x200)
    assert "start_new_session" not in captured["kwargs"]


def test_no_hardcoded_python3_spawn():
    # Worker spawns must use sys.executable, never a literal "python3".
    src = Path(hh.__file__).read_text()
    assert '"python3"' not in src


def test_exclusive_lock_is_mutually_exclusive(tmp_path):
    from scripts.migrate_global import migration_lock

    with migration_lock(tmp_path) as first:
        assert first
        with migration_lock(tmp_path) as second:
            assert not second
    with migration_lock(tmp_path) as acquired_after_release:
        assert acquired_after_release


# --- state: PPID-index start-time portability ---------------------------------

def test_pid_started_at_none_when_start_time_unsupported(monkeypatch):
    # On platforms without process start-time support (e.g. Windows), the lookup
    # short-circuits to None even for a live pid — no `ps` subprocess is spawned.
    import scripts.state as state
    monkeypatch.setattr(state, "_START_TIME_SUPPORTED", False)
    assert state.pid_started_at(os.getpid()) is None


def test_resolve_trusts_ppid_alone_when_start_time_unsupported(monkeypatch, tmp_path):
    # Windows path: no started_at file exists at all, yet the session must resolve
    # from the PPID mapping alone.
    import scripts.state as state
    monkeypatch.setattr(state, "_START_TIME_SUPPORTED", False)
    ppid = 4242
    ppid_dir = tmp_path / ".buddy" / "by-ppid" / str(ppid)
    ppid_dir.mkdir(parents=True)
    (ppid_dir / "session_id").write_text("sess-windows\n")
    assert state.resolve_session_id_for_command(tmp_path, ppid) == "sess-windows"


def test_resolve_accepts_matching_start_time_when_supported(monkeypatch, tmp_path):
    # POSIX path: a matching stored start-time resolves the session.
    import scripts.state as state
    monkeypatch.setattr(state, "_START_TIME_SUPPORTED", True)
    monkeypatch.setattr(state, "pid_started_at", lambda pid: "MATCHING")
    ppid = 4242
    ppid_dir = tmp_path / ".buddy" / "by-ppid" / str(ppid)
    ppid_dir.mkdir(parents=True)
    (ppid_dir / "session_id").write_text("sess-posix\n")
    (ppid_dir / "started_at").write_text("MATCHING\n")
    assert state.resolve_session_id_for_command(tmp_path, ppid) == "sess-posix"


def test_resolve_rejects_mismatched_start_time_when_supported(monkeypatch, tmp_path):
    # POSIX regression guard: a stale (mismatched) start-time must NOT resolve via
    # the by-ppid index — PID-reuse safety is preserved. With no pointer/lone-dir
    # fallback present, resolution is None.
    import scripts.state as state
    monkeypatch.setattr(state, "_START_TIME_SUPPORTED", True)
    monkeypatch.setattr(state, "pid_started_at", lambda pid: "A DIFFERENT TIME")
    ppid = 4242
    ppid_dir = tmp_path / ".buddy" / "by-ppid" / str(ppid)
    ppid_dir.mkdir(parents=True)
    (ppid_dir / "session_id").write_text("sess-stale\n")
    (ppid_dir / "started_at").write_text("OLD TIME\n")
    assert state.resolve_session_id_for_command(tmp_path, ppid) is None


def test_resolve_rejects_dead_pid_when_supported(monkeypatch, tmp_path):
    # POSIX: a by-ppid entry whose pid is gone (pid_started_at -> None) must NOT
    # resolve via the index. Guards the `current_started and ...` truthy check.
    import scripts.state as state
    monkeypatch.setattr(state, "_START_TIME_SUPPORTED", True)
    monkeypatch.setattr(state, "pid_started_at", lambda pid: None)
    ppid = 4242
    ppid_dir = tmp_path / ".buddy" / "by-ppid" / str(ppid)
    ppid_dir.mkdir(parents=True)
    (ppid_dir / "session_id").write_text("sess-dead\n")
    (ppid_dir / "started_at").write_text("SOME TIME\n")
    assert state.resolve_session_id_for_command(tmp_path, ppid) is None


# --- state: PPID-index write / gc / remove (Python port of the bash blocks) ---

def test_update_ppid_index_writes_pointer_and_entry(tmp_path):
    import scripts.state as state
    ppid = os.getpid()  # a live pid, so start-time is available on POSIX
    state.update_ppid_index(tmp_path, "sid-x", ppid)
    assert (tmp_path / ".buddy" / ".current_session_id").read_text() == "sid-x"
    entry = tmp_path / ".buddy" / "by-ppid" / str(ppid)
    assert (entry / "session_id").read_text() == "sid-x"
    if state._START_TIME_SUPPORTED:
        assert (entry / "started_at").read_text().strip()  # written on POSIX


def test_gc_ppid_index_prunes_stale_keeps_live_and_self(tmp_path, monkeypatch):
    import scripts.state as state
    monkeypatch.setattr(state, "_START_TIME_SUPPORTED", True)
    # 111 = keep_ppid (skipped), 222 = dead pid, 444 = alive+match, 555 = reused
    monkeypatch.setattr(
        state, "pid_started_at",
        lambda pid: {111: "LIVE", 444: "MATCH", 555: "FRESH"}.get(pid),
    )
    by = tmp_path / ".buddy" / "by-ppid"
    for pid, stored in (("111", "LIVE"), ("222", "OLD"), ("444", "MATCH"), ("555", "STALE")):
        (by / pid).mkdir(parents=True)
        (by / pid / "started_at").write_text(stored)
    state.gc_ppid_index(tmp_path, keep_ppid=111)
    assert (by / "111").is_dir()      # keep_ppid — never touched
    assert not (by / "222").exists()  # dead pid — pruned
    assert (by / "444").is_dir()      # alive + start-time match — kept
    assert not (by / "555").exists()  # alive but start-time drift (reuse) — pruned


def test_gc_ppid_index_noop_when_start_time_unsupported(tmp_path, monkeypatch):
    import scripts.state as state
    monkeypatch.setattr(state, "_START_TIME_SUPPORTED", False)
    by = tmp_path / ".buddy" / "by-ppid" / "999"
    by.mkdir(parents=True)
    (by / "started_at").write_text("whatever")
    state.gc_ppid_index(tmp_path, keep_ppid=111)
    assert by.is_dir()  # cannot verify reuse without start-time → leave entries


def test_remove_ppid_entry(tmp_path):
    import scripts.state as state
    entry = tmp_path / ".buddy" / "by-ppid" / "321"
    entry.mkdir(parents=True)
    (entry / "session_id").write_text("x")
    state.remove_ppid_entry(tmp_path, 321)
    assert not entry.exists()
    state.remove_ppid_entry(tmp_path, 321)  # missing entry → no-op, no raise


# --- summon_bootstrap.discover: pure-Python scope precedence (no bash) ---------

def test_discover_precedence_project_over_global_over_builtin(tmp_path, monkeypatch):
    import scripts.summon_bootstrap as sb

    builtin = tmp_path / "builtin"
    (builtin / "skills" / "alpha").mkdir(parents=True)
    (builtin / "skills" / "alpha" / "SKILL.md").write_text("builtin-alpha")
    monkeypatch.setattr(sb, "PLUGIN_ROOT", builtin)

    gh = tmp_path / "gh"
    (gh / "skills" / "alpha").mkdir(parents=True)
    (gh / "skills" / "alpha" / "SKILL.md").write_text("global-alpha")  # overrides builtin
    (gh / "skills" / "beta").mkdir(parents=True)
    (gh / "skills" / "beta" / "SKILL.md").write_text("global-beta")
    monkeypatch.setenv("BUDDY_HOME", str(gh))

    proj = tmp_path / "proj"
    (proj / ".buddy" / "skills" / "beta").mkdir(parents=True)
    (proj / ".buddy" / "skills" / "beta" / "SKILL.md").write_text("proj-beta")  # overrides global

    idx = sb.discover(proj)
    assert set(idx) == {"alpha", "beta"}
    assert idx["alpha"][0] == "global"   # global beat builtin
    assert idx["beta"][0] == "project"   # project beat global
