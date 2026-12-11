"""Tests for hook helper functions that mutate state.json."""
import json
from pathlib import Path

import pytest

from scripts.hook_helpers import (
    handle_session_start,
    handle_post_tool_use,
    handle_user_prompt_submit,
)
from scripts.state import load_state, save_state, default_state


def test_session_start_resets_session_scoped_fields(tmp_path):
    path = tmp_path / "state.json"
    s = default_state()
    s["signals"]["prompt_count"] = 99
    s["signals"]["tool_call_count"] = 200
    s["signals"]["recent_errors"] = [{"ts": 1, "tool": "Bash", "error": "x"}]
    s["signals"]["last_edit_ts"] = 1000
    s["signals"]["last_commit_ts"] = 999
    save_state(path, s)

    handle_session_start({"timestamp": 5000}, path=path)
    result = load_state(path)

    assert result["signals"]["prompt_count"] == 0
    assert result["signals"]["tool_call_count"] == 0
    assert result["signals"]["recent_errors"] == []
    assert result["signals"]["session_start_ts"] == 5000
    assert result["signals"]["last_edit_ts"] == 1000
    assert result["signals"]["last_commit_ts"] == 999



def test_session_start_clears_root_cwd(tmp_path):
    """Session start clears root_cwd — it's set by the first workspace(action="activate") response."""
    from scripts.hook_helpers import handle_session_start
    from scripts.state import load_state, save_state, default_state

    state_path = tmp_path / "state.json"

    # Pre-seed a stale root_cwd from a previous session
    stale = default_state()
    stale["signals"]["root_cwd"] = "/stale/from/other/session"
    save_state(state_path, stale)

    event = {"timestamp": 100, "cwd": "/home/user/myproject"}
    handle_session_start(event, state_path)

    state = load_state(state_path)
    assert state["signals"]["root_cwd"] == "", \
        "session start should clear root_cwd, not set it from event['cwd']"


def test_post_tool_use_increments_counter(tmp_path):
    path = tmp_path / "state.json"
    save_state(path, default_state())

    event = {"tool_name": "Read", "timestamp": 1000}
    handle_post_tool_use(event, path=path)
    result = load_state(path)

    assert result["signals"]["tool_call_count"] == 1


def test_post_tool_use_edit_updates_last_edit_ts(tmp_path):
    path = tmp_path / "state.json"
    save_state(path, default_state())

    handle_post_tool_use({"tool_name": "Edit", "timestamp": 1234}, path=path)
    result = load_state(path)

    assert result["signals"]["last_edit_ts"] == 1234


def test_post_tool_use_bash_git_commit_updates_last_commit(tmp_path):
    path = tmp_path / "state.json"
    save_state(path, default_state())

    event = {
        "tool_name": "Bash",
        "timestamp": 5000,
        "tool_input": {"command": "git commit -m 'feat: x'"},
    }
    handle_post_tool_use(event, path=path)
    result = load_state(path)

    assert result["signals"]["last_commit_ts"] == 5000


def test_post_tool_use_error_appends_recent_errors(tmp_path):
    path = tmp_path / "state.json"
    save_state(path, default_state())

    event = {"tool_name": "Edit", "timestamp": 100, "tool_error": "bad path"}
    handle_post_tool_use(event, path=path)
    result = load_state(path)

    errors = result["signals"]["recent_errors"]
    assert len(errors) == 1
    assert errors[0]["tool"] == "Edit"


def test_post_tool_use_recent_errors_capped_at_10(tmp_path):
    path = tmp_path / "state.json"
    save_state(path, default_state())

    for i in range(15):
        handle_post_tool_use(
            {"tool_name": "Edit", "timestamp": i, "tool_error": f"err{i}"},
            path=path,
        )
    result = load_state(path)
    assert len(result["signals"]["recent_errors"]) == 10
    assert result["signals"]["recent_errors"][0]["error"] == "err5"


def test_user_prompt_submit_increments_prompt_count(tmp_path):
    path = tmp_path / "state.json"
    save_state(path, default_state())

    handle_user_prompt_submit({"timestamp": 2000}, path=path)
    handle_user_prompt_submit({"timestamp": 2100}, path=path)
    result = load_state(path)

    assert result["signals"]["prompt_count"] == 2
    assert result["signals"]["idle_ts"] == 2100


from scripts.narrative import append_entry, read_narrative
from scripts.verdicts import write_verdict, read_verdicts


def test_session_start_clears_narrative_and_verdicts(tmp_path):
    state_path = tmp_path / "state.json"
    narrative_path = tmp_path / "narrative.jsonl"
    verdicts_path = tmp_path / "verdicts.json"

    # Pre-fill narrative and verdicts
    append_entry(narrative_path, "action", "old stuff")
    write_verdict(verdicts_path, {
        "ts": 1, "verdict": "plan-drift", "severity": "blocking",
        "evidence": "x", "correction": "y", "affected_files": [],
        "acknowledged": False,
    }, session_id="old-sess")

    event = {"timestamp": 1_000_000}
    from scripts.hook_helpers import handle_session_start
    handle_session_start(event, path=state_path,
                         narrative_path=narrative_path,
                         verdicts_path=verdicts_path)

    assert read_narrative(narrative_path) == []
    assert read_verdicts(verdicts_path)["active_verdicts"] == []



def test_cs_active_project_clears_on_absolute_home_path(tmp_path):
    """Restoring home via absolute path must clear cs_active_project."""
    from scripts.hook_helpers import handle_session_start, handle_cs_tool_use
    from scripts.state import load_state

    state_path = tmp_path / "state.json"
    session_dir = tmp_path / ".buddy" / "test-session"
    session_dir.mkdir(parents=True)

    # Session start stores root_cwd
    handle_session_start(
        {"timestamp": 100, "cwd": "/home/user/myproject"}, state_path,
    )

    # Activate a foreign project
    handle_cs_tool_use(
        event={
            "tool_name": "mcp__codescout__workspace",
            "tool_input": {"action": "activate", "path": "/tmp/foreign"},
            "cwd": "/home/user/myproject",
        },
        session_dir=session_dir,
        state_path=state_path,
        session_id="test-session",
    )
    state = load_state(state_path)
    assert state["signals"]["cs_active_project"] == "/tmp/foreign"

    # Restore home via absolute path (not ".")
    handle_cs_tool_use(
        event={
            "tool_name": "mcp__codescout__workspace",
            "tool_input": {"action": "activate", "path": "/home/user/myproject"},
            "cwd": "/home/user/myproject",
        },
        session_dir=session_dir,
        state_path=state_path,
        session_id="test-session",
    )
    state = load_state(state_path)
    assert state["signals"]["cs_active_project"] is None, \
        "absolute home path should clear cs_active_project"
def test_first_workspace_activate_sets_root_cwd_from_response(tmp_path):
    """The first workspace(action="activate") is the home project: root_cwd
    comes from the response's project_root, not from event['cwd']."""
    from scripts.hook_helpers import handle_session_start, handle_cs_tool_use
    from scripts.state import load_state

    state_path = tmp_path / "state.json"
    session_dir = tmp_path / ".buddy" / "test-session"
    session_dir.mkdir(parents=True)
    handle_session_start({"timestamp": 100, "cwd": "/launch/dir"}, state_path)

    handle_cs_tool_use(
        event={
            "tool_name": "mcp__codescout__workspace",
            "tool_input": {"action": "activate", "path": "."},
            "tool_response": {"project_root": "/real/home"},
            "cwd": "/launch/dir",
        },
        session_dir=session_dir,
        state_path=state_path,
        session_id="test-session",
    )
    sig = load_state(state_path)["signals"]
    assert sig["root_cwd"] == "/real/home"
    assert sig["cs_active_project"] is None


def test_workspace_status_does_not_touch_cs_active_project(tmp_path):
    """Only action="activate" moves the active project. A status call that
    carries a path must leave cs_active_project and root_cwd alone."""
    from scripts.hook_helpers import handle_session_start, handle_cs_tool_use
    from scripts.state import load_state

    state_path = tmp_path / "state.json"
    session_dir = tmp_path / ".buddy" / "test-session"
    session_dir.mkdir(parents=True)
    handle_session_start({"timestamp": 100, "cwd": "/home/user/myproject"}, state_path)

    handle_cs_tool_use(
        event={
            "tool_name": "mcp__codescout__workspace",
            "tool_input": {"action": "status", "path": "/tmp/foreign"},
            "tool_response": {"project_root": "/tmp/foreign"},
            "cwd": "/home/user/myproject",
        },
        session_dir=session_dir,
        state_path=state_path,
        session_id="test-session",
    )
    sig = load_state(state_path)["signals"]
    assert sig["cs_active_project"] is None
    assert not sig["root_cwd"]


def test_post_tool_use_cs_path_uses_event_cwd_not_root_cwd(tmp_path):
    """PostToolUse must derive cs session_dir from event['cwd'], not root_cwd.

    root_cwd is a shared global signal overwritten by every concurrent session.
    If PostToolUse used it for path derivation, Session B's activate_project
    would redirect Session A's verdicts into Session B's project tree.
    """
    from scripts.hook_helpers import handle_post_tool_use
    from scripts.state import load_state, save_state, default_state

    state_path = tmp_path / "state.json"
    state = default_state()

    project_a = tmp_path / "project_a"
    project_b = tmp_path / "project_b"
    project_a.mkdir()
    project_b.mkdir()
    (project_a / ".git").mkdir()
    (project_b / ".git").mkdir()

    # Simulate another session having stomped root_cwd with project_b
    state["signals"]["root_cwd"] = str(project_b)
    save_state(state_path, state)

    event = {
        "tool_name": "mcp__codescout__list_symbols",
        "tool_input": {"path": "src/"},
        "tool_output": "{}",
        "cwd": str(project_a),
        "session_id": "sess-a",
        "timestamp": 1000,
    }
    handle_post_tool_use(event, path=state_path)

    log_in_a = project_a / ".buddy" / "sess-a" / "cs_tool_log.jsonl"
    log_in_b = project_b / ".buddy" / "sess-a" / "cs_tool_log.jsonl"

    assert log_in_a.exists(), "cs_tool_log must land under event['cwd'], not root_cwd"
    assert not log_in_b.exists(), "verdicts must not leak into another session's project dir"


def test_session_start_subagent_does_not_reset_parent_signals(tmp_path):
    """SessionStart fired by a subagent must not reset the parent session's
    global signals.

    Detection heuristic: incoming session_id != stored current_session_id
    AND session_start_ts is recent (< 600s ago) → treat as subagent, skip reset.
    """
    from scripts.hook_helpers import handle_session_start
    from scripts.state import load_state, save_state, default_state

    state_path = tmp_path / "state.json"
    state = default_state()

    parent_ts = 1_000_000
    parent_sid = "parent-session-id"

    # Simulate active parent session
    state["current_session_id"] = parent_sid
    state["signals"]["session_start_ts"] = parent_ts
    state["signals"]["cs_tool_call_count"] = 50
    state["signals"]["recent_errors"] = [{"ts": 1, "tool": "Bash", "error": "x"}]
    save_state(state_path, state)

    # Subagent fires SessionStart 30 seconds later with a different session_id
    subagent_ts = parent_ts + 30
    handle_session_start(
        {"timestamp": subagent_ts, "session_id": "subagent-session-id", "source": "startup"},
        path=state_path,
    )

    result = load_state(state_path)
    # Parent session signals must NOT be reset
    assert result["signals"]["session_start_ts"] == parent_ts, \
        "subagent must not reset parent session_start_ts"
    assert result["signals"]["cs_tool_call_count"] == 50, \
        "subagent must not reset parent cs_tool_call_count"
    assert result["signals"]["recent_errors"] != [], \
        "subagent must not clear parent recent_errors"
    # current_session_id must remain the parent's
    assert result.get("current_session_id") == parent_sid


def test_session_start_new_top_level_session_still_resets(tmp_path):
    """A real new top-level session (session_id changed, long time gap) must
    still trigger a full signal reset.
    """
    from scripts.hook_helpers import handle_session_start
    from scripts.state import load_state, save_state, default_state

    state_path = tmp_path / "state.json"
    state = default_state()

    old_ts = 1_000_000
    state["current_session_id"] = "old-session-id"
    state["signals"]["session_start_ts"] = old_ts
    state["signals"]["cs_tool_call_count"] = 99
    save_state(state_path, state)

    # New session starts 2 hours later
    new_ts = old_ts + 7200
    handle_session_start(
        {"timestamp": new_ts, "session_id": "new-session-id", "source": "startup"},
        path=state_path,
    )

    result = load_state(state_path)
    assert result["signals"]["session_start_ts"] == new_ts, \
        "real new session must update session_start_ts"
    assert result["signals"]["cs_tool_call_count"] == 0, \
        "real new session must reset cs_tool_call_count"
    assert result.get("current_session_id") == "new-session-id"


def test_session_start_resume_within_600s_is_not_treated_as_subagent(tmp_path):
    """source='resume' must always trigger a full reset even within 600s.

    Without checking source, a quick --resume to a different session could be
    falsely identified as a subagent and skip the signal reset.
    """
    from scripts.hook_helpers import handle_session_start
    from scripts.state import load_state, save_state, default_state

    state_path = tmp_path / "state.json"
    state = default_state()

    parent_ts = 1_000_000
    state["current_session_id"] = "session-a"
    state["signals"]["session_start_ts"] = parent_ts
    state["signals"]["cs_tool_call_count"] = 42
    save_state(state_path, state)

    # User quickly resumes a different session (within 600s)
    resume_ts = parent_ts + 10
    handle_session_start(
        {"timestamp": resume_ts, "session_id": "session-b", "source": "resume"},
        path=state_path,
    )

    result = load_state(state_path)
    assert result["signals"]["cs_tool_call_count"] == 0, \
        "resume must reset signals regardless of time gap"
    assert result["signals"]["session_start_ts"] == resume_ts
    assert result.get("current_session_id") == "session-b"



def test_session_start_resume_carries_active_specialists_from_prev_sid(tmp_path):
    """On source=resume with BUDDY_PREV_SID set, copy active_specialists from
    the prev session's state.json into the new one, and record parent_sid.
    """
    import os
    from scripts.hook_helpers import handle_session_start
    from scripts.state import load_state, save_state, default_state

    project = tmp_path
    (project / ".git").mkdir()
    prev_sid = "prev-sid-aaa"
    new_sid = "new-sid-bbb"

    prev_state = default_state()
    prev_state["current_session_id"] = prev_sid
    prev_state["active_specialists"] = ["debugging-yeti", "prompt-hamsa"]
    prev_path = project / ".buddy" / prev_sid / "state.json"
    save_state(prev_path, prev_state)

    new_path = project / ".buddy" / new_sid / "state.json"

    os.environ["BUDDY_PREV_SID"] = prev_sid
    try:
        handle_session_start(
            {"timestamp": 1700000000, "session_id": new_sid,
             "source": "resume", "cwd": str(project)},
            path=new_path,
        )
    finally:
        del os.environ["BUDDY_PREV_SID"]

    result = load_state(new_path)
    assert result["active_specialists"] == ["debugging-yeti", "prompt-hamsa"]
    assert result["parent_sid"] == prev_sid
    assert result["current_session_id"] == new_sid


def test_session_start_compact_ignores_a_peer_in_the_last_writer_pointer(tmp_path, capsys):
    """A compaction keeps the session id, so the compacting session is its OWN previous session.

    Measured 2026-11-26 (Claude Code 2.1.332): the compact SessionStart event carries the
    same session_id as the session that compacted (probe: `claude -p`, then `/compact`
    with --resume; and all rows of a real compacted transcript carry one sid). BUDDY_PREV_SID
    comes from `.buddy/.current_session_id`, which is last-writer across every session of the
    repository, so on compact it names a PEER. Reading the peer's state released the peer's
    specialists in this session's notice and left this session's own unnamed.
    """
    import os
    from scripts.hook_helpers import handle_session_start
    from scripts.state import load_state, save_state, default_state

    project = tmp_path
    (project / ".git").mkdir()
    own_sid, peer_sid = "sid-own-compacting", "sid-peer"

    for sid, specialists in ((own_sid, ["architecture-snow-lion"]),
                             (peer_sid, ["debugging-yeti", "prompt-hamsa"])):
        st = default_state()
        st["current_session_id"] = sid
        st["active_specialists"] = specialists
        save_state(project / ".buddy" / sid / "state.json", st)

    own_path = project / ".buddy" / own_sid / "state.json"
    os.environ["BUDDY_PREV_SID"] = peer_sid  # what hook_entry exports: the last writer
    try:
        handle_session_start(
            {"timestamp": 1700000000, "session_id": own_sid,
             "source": "compact", "cwd": str(project)},
            path=own_path,
        )
    finally:
        del os.environ["BUDDY_PREV_SID"]

    out = capsys.readouterr().out
    assert "architecture-snow-lion" in out, "the notice must name this session's own specialist"
    assert "debugging-yeti" not in out and "prompt-hamsa" not in out, \
        "the notice named a peer session's specialists"
    result = load_state(own_path)
    assert result["active_specialists"] == []
    assert result.get("parent_sid") != peer_sid, "a peer was recorded as this session's parent"
    # the peer's own state is untouched
    assert load_state(project / ".buddy" / peer_sid / "state.json")["active_specialists"] == \
        ["debugging-yeti", "prompt-hamsa"]



def test_session_start_compact_releases_active_specialists(tmp_path):
    """On compact the session id is unchanged: the compacting session releases ITS OWN specialists."""
    from scripts.hook_helpers import handle_session_start
    from scripts.state import load_state, save_state, default_state

    project = tmp_path
    (project / ".git").mkdir()
    sid = "same-sid"

    state = default_state()
    state["current_session_id"] = sid
    state["active_specialists"] = ["testing-snow-leopard"]
    path = project / ".buddy" / sid / "state.json"
    save_state(path, state)

    handle_session_start(
        {"timestamp": 1700000000, "session_id": sid,
         "source": "compact", "cwd": str(project)},
        path=path,
    )

    result = load_state(path)
    assert result["active_specialists"] == []
    assert not result.get("parent_sid"), "a compaction has no parent session"
def test_session_start_compact_from_subagent_leaves_parent_state_alone(tmp_path, capsys):
    """A SUBAGENT's compaction must not touch the parent's state.

    Measured 2026-09-01 (docs/issues/archive/2026-09-01-subagent-compaction-fires-parent-
    session-compact.md): when a subagent runs out of context, Claude Code fires
    SessionStart source="compact" carrying the PARENT's session_id. The
    `is_subagent` heuristic cannot catch it — it requires source=="startup" AND a
    differing sid, and a subagent compact has neither — so the event falls through
    to the full-signal-reset path and wipes state that is not its own.

    `agent_id` is the documented discriminator. CC's hook input schema:
    "Subagent identifier. Present only when the hook fires from within a subagent
    ... Use this field (not agent_type) to distinguish subagents."
    """
    from scripts.hook_helpers import handle_session_start
    from scripts.state import load_state, save_state, default_state

    project = tmp_path
    (project / ".git").mkdir()
    sid = "parent-sid"

    parent = default_state()
    parent["current_session_id"] = sid
    parent["active_specialists"] = ["debugging-yeti", "prompt-hamsa"]
    parent["signals"]["cs_active_project"] = "/some/proj"
    parent["signals"]["root_cwd"] = "/some/proj"
    parent["signals"]["session_start_ts"] = 1700000000
    state_path = project / ".buddy" / sid / "state.json"
    save_state(state_path, parent)

    # A subagent inside this session compacts: source="compact", PARENT's sid,
    # plus agent_id identifying the subagent.
    handle_session_start(
        {"timestamp": 1700000900, "session_id": sid, "source": "compact",
         "cwd": str(project), "agent_id": "agent-abc123"},
        path=state_path,
    )

    result = load_state(state_path)
    assert result["active_specialists"] == ["debugging-yeti", "prompt-hamsa"], \
        "a subagent's compaction released the PARENT's specialists"
    assert result["signals"]["cs_active_project"] == "/some/proj", \
        "a subagent's compaction reset the PARENT's cs_active_project"
    assert result["signals"]["root_cwd"] == "/some/proj", \
        "a subagent's compaction reset the PARENT's root_cwd"
    assert "buddy:reloaded" not in capsys.readouterr().out, \
        "a subagent's compaction emitted a reload block into the parent's context"
def test_session_start_fork_behaves_like_resume(tmp_path):
    """`fork` restores a transcript, so it must NOT release specialists.

    The SessionStart source enum in CC 2.1.252 is
    ["startup","resume","clear","compact","fork"] — five values. buddy handled
    four; `fork` fell through to the full-signal-reset path with no specialist
    handling at all, so it neither carried them (like resume) nor released them
    with a notice (like compact) — the statusline simply disagreed with context.

    Resume semantics are the right ones, and the schema says so rather than it
    being a guess: `seconds_since_last_response` and `context_tokens` are both
    documented as "resume/fork: ... the resumed transcript's last response",
    i.e. a fork has a restored transcript, so the persona bodies are present.
    See docs/issues/archive/2026-09-01-subagent-compaction-fires-parent-session-compact.md
    """
    import os
    from scripts.hook_helpers import handle_session_start
    from scripts.state import load_state, save_state, default_state

    project = tmp_path
    (project / ".git").mkdir()
    prev_sid = "prev-sid"
    new_sid = "forked-sid"

    prev = default_state()
    prev["active_specialists"] = ["testing-snow-leopard"]
    save_state(project / ".buddy" / prev_sid / "state.json", prev)

    new_path = project / ".buddy" / new_sid / "state.json"
    os.environ["BUDDY_PREV_SID"] = prev_sid
    try:
        handle_session_start(
            {"timestamp": 1700000000, "session_id": new_sid,
             "source": "fork", "cwd": str(project)},
            path=new_path,
        )
    finally:
        del os.environ["BUDDY_PREV_SID"]

    result = load_state(new_path)
    assert result["active_specialists"] == ["testing-snow-leopard"], \
        "fork dropped the specialists whose bodies the restored transcript still holds"
    assert result["parent_sid"] == prev_sid


def test_session_start_subagent_startup_detected_by_agent_id_beyond_the_600s_window(tmp_path):
    """A subagent spawned >600s into a session must still be recognised.

    The `is_subagent` heuristic requires `ts - prev_start_ts < 600`, so a subagent
    dispatched eleven minutes into a long session was read as a brand-new
    top-level session and reset the parent's signals. `agent_id` is present
    whenever the hook fires from inside a subagent and carries no time bound, so
    it catches this; the timing heuristic stays as the fallback for builds that
    do not send the field.
    """
    from scripts.hook_helpers import handle_session_start
    from scripts.state import load_state, save_state, default_state

    project = tmp_path
    (project / ".git").mkdir()
    sid = "parent-sid"

    parent = default_state()
    parent["current_session_id"] = sid
    parent["signals"]["session_start_ts"] = 1700000000
    parent["signals"]["cs_active_project"] = "/some/proj"
    parent["active_specialists"] = ["debugging-yeti"]
    state_path = project / ".buddy" / sid / "state.json"
    save_state(state_path, parent)

    # 1800s later — well outside the 600s window the heuristic can see.
    handle_session_start(
        {"timestamp": 1700001800, "session_id": "subagent-own-sid",
         "source": "startup", "cwd": str(project), "agent_id": "agent-xyz"},
        path=state_path,
    )

    result = load_state(state_path)
    assert result["signals"]["cs_active_project"] == "/some/proj", \
        "a late subagent startup reset the parent's signals"
    assert result["active_specialists"] == ["debugging-yeti"]


def test_session_start_startup_does_not_carry_active_specialists(tmp_path):
    """Cold startup must not pull in prior specialists even if BUDDY_PREV_SID
    is set (defensive — startup means fresh intent).
    """
    import os
    from scripts.hook_helpers import handle_session_start
    from scripts.state import load_state, save_state, default_state

    project = tmp_path
    (project / ".git").mkdir()
    prev_sid = "prev-sid"
    new_sid = "new-sid"

    prev_state = default_state()
    prev_state["active_specialists"] = ["debugging-yeti"]
    save_state(project / ".buddy" / prev_sid / "state.json", prev_state)

    new_path = project / ".buddy" / new_sid / "state.json"
    os.environ["BUDDY_PREV_SID"] = prev_sid
    try:
        handle_session_start(
            {"timestamp": 1700000000, "session_id": new_sid,
             "source": "startup", "cwd": str(project)},
            path=new_path,
        )
    finally:
        del os.environ["BUDDY_PREV_SID"]

    result = load_state(new_path)
    assert result["active_specialists"] == []
    assert result["parent_sid"] == ""


def test_session_start_resume_no_prev_sid_is_noop_on_specialists(tmp_path):
    from scripts.hook_helpers import handle_session_start
    from scripts.state import load_state

    (tmp_path / ".git").mkdir()
    new_path = tmp_path / ".buddy" / "sid" / "state.json"
    handle_session_start(
        {"timestamp": 1700000000, "session_id": "sid",
         "source": "resume", "cwd": str(tmp_path)},
        path=new_path,
    )
    result = load_state(new_path)
    assert result["active_specialists"] == []
    assert result["parent_sid"] == ""


def test_pending_migration_sources_detects_artifacts(tmp_path):
    from scripts.hook_helpers import _pending_migration_sources
    (tmp_path / ".claude-sdd" / "buddy" / "skills").mkdir(parents=True)
    (tmp_path / ".claude-kat" / "buddy").mkdir(parents=True)
    (tmp_path / ".claude-kat" / "buddy" / "summons.log").write_text("x\n")
    # .claude has a buddy dir but NO known artifact -> not pending.
    (tmp_path / ".claude" / "buddy").mkdir(parents=True)
    found = _pending_migration_sources(tmp_path, tmp_path / ".buddy")
    names = {p.parent.name for p in found}
    assert names == {".claude-sdd", ".claude-kat"}


def test_pending_migration_sources_empty_when_none(tmp_path):
    from scripts.hook_helpers import _pending_migration_sources
    assert _pending_migration_sources(tmp_path, tmp_path / ".buddy") == []


@pytest.fixture
def migration_profile(tmp_path, monkeypatch):
    profile = tmp_path / "active-profile"
    profile.mkdir()
    monkeypatch.setenv("BUDDY_HOOK_PROFILE_DIR", str(profile))
    monkeypatch.delenv("BUDDY_NO_AUTO_MIGRATE", raising=False)


def _legacy_profile(home, name):
    """Create <home>/<name>/buddy with one skill, one memory, a summons log."""
    b = home / name / "buddy"
    (b / "skills" / "codescout-pika").mkdir(parents=True)
    (b / "skills" / "codescout-pika" / "SKILL.md").write_text("pika\n")
    (b / "memory" / "debugging-yeti").mkdir(parents=True)
    (b / "memory" / "debugging-yeti" / "flaky.md").write_text("lesson\n")
    (b / "summons.log").write_text("2026-01-01 yeti\n")
    return b


def test_auto_migrate_happy_path(tmp_path, migration_profile):
    from scripts.hook_helpers import auto_migrate_if_needed
    src = _legacy_profile(tmp_path, ".claude-sdd")
    dest = tmp_path / ".buddy"
    line = auto_migrate_if_needed(home=tmp_path, dest=dest)
    # merged into dest
    assert (dest / "skills" / "codescout-pika" / "SKILL.md").read_text() == "pika\n"
    assert (dest / "memory" / "debugging-yeti" / "flaky.md").read_text() == "lesson\n"
    assert (dest / "summons.log").read_text() == "2026-01-01 yeti\n"
    # source artifacts deleted + empty buddy dir removed
    assert not src.exists()
    assert isinstance(line, str) and "migrated" in line
    # idempotent
    assert auto_migrate_if_needed(home=tmp_path, dest=dest) is None


def test_auto_migrate_reports_replacement_when_backup_is_reused(tmp_path, migration_profile):
    import os

    from scripts.hook_helpers import auto_migrate_if_needed

    src = tmp_path / ".claude-sdd" / "buddy"
    src.mkdir(parents=True)
    incoming = tmp_path / "linked-identity.json"
    incoming.write_text('{"label": "newer"}\n', encoding="utf-8")
    os.utime(incoming, (2000, 2000))
    source = src / "identity.json"
    source.symlink_to(incoming)

    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    older = '{"label": "older"}\n'
    target.write_text(older, encoding="utf-8")
    os.utime(target, (1000, 1000))
    backup = dest / ".migration-backup" / ".claude-sdd" / "identity.json"
    backup.parent.mkdir(parents=True)
    backup.write_text(older, encoding="utf-8")

    message = auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert target.read_text(encoding="utf-8") == incoming.read_text(encoding="utf-8")
    assert backup.read_text(encoding="utf-8") == older
    assert source.is_symlink()
    assert message is not None
    assert "migrated 1 file(s)" in message
    assert "cleaned migrated entries in 0 profile(s)" in message
    assert auto_migrate_if_needed(home=tmp_path, dest=dest) is None


def test_auto_migrate_reports_history_without_configuration_changes(tmp_path, migration_profile):
    from scripts.hook_helpers import auto_migrate_if_needed

    src = tmp_path / ".claude-sdd" / "buddy"
    src.mkdir(parents=True)
    imported = tmp_path / "linked-history.log"
    new_event = "200\tplanning-crane\tsummoned\n"
    old_event = "100\tdebugging-yeti\tsummoned\n"
    imported.write_text(old_event + new_event + new_event, encoding="utf-8")
    source = src / "summons.log"
    source.symlink_to(imported)
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "summons.log"
    target.write_text(old_event, encoding="utf-8")

    message = auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert target.read_text(encoding="utf-8") == old_event + new_event
    assert source.is_symlink()
    assert message is not None
    assert "imported 1 summons event(s)" in message
    assert auto_migrate_if_needed(home=tmp_path, dest=dest) is None


def test_auto_migrate_respects_kill_switch(tmp_path, monkeypatch, migration_profile):
    from scripts.hook_helpers import auto_migrate_if_needed
    monkeypatch.setenv("BUDDY_NO_AUTO_MIGRATE", "1")
    src = _legacy_profile(tmp_path, ".claude-sdd")
    assert auto_migrate_if_needed(home=tmp_path, dest=tmp_path / ".buddy") is None
    assert src.exists()  # untouched


def test_auto_migrate_skips_when_profile_cannot_be_checked(tmp_path, monkeypatch):
    from scripts.hook_helpers import auto_migrate_if_needed

    monkeypatch.delenv("BUDDY_NO_AUTO_MIGRATE", raising=False)
    profile = tmp_path / "profile"
    profile.touch()
    monkeypatch.setenv("BUDDY_HOOK_PROFILE_DIR", str(profile))
    src = _legacy_profile(tmp_path, ".claude-sdd")
    dest = tmp_path / ".buddy"

    assert auto_migrate_if_needed(home=tmp_path, dest=dest) is None
    assert (src / "skills" / "codescout-pika" / "SKILL.md").read_text() == "pika\n"
    assert not dest.exists()


@pytest.mark.parametrize("alias", [False, True])
def test_auto_migrate_keeps_a_legacy_directory_used_as_destination(
    tmp_path, migration_profile, alias
):
    from scripts.hook_helpers import auto_migrate_if_needed

    canonical = _legacy_profile(tmp_path, ".claude")
    dest = canonical
    if alias:
        dest = tmp_path / "buddy-link"
        dest.symlink_to(canonical, target_is_directory=True)
    src = _legacy_profile(tmp_path, ".claude-sdd")
    (src / "skills" / "extra").mkdir()
    (src / "skills" / "extra" / "SKILL.md").write_text("extra\n")

    message = auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert "migrated" in message
    assert (canonical / "skills" / "codescout-pika" / "SKILL.md").read_text() == "pika\n"
    assert (canonical / "skills" / "extra" / "SKILL.md").read_text() == "extra\n"
    assert not src.exists()
    assert auto_migrate_if_needed(home=tmp_path, dest=dest) is None


@pytest.mark.parametrize("linked", [True, False], ids=["symbolic-link", "hard-link"])
@pytest.mark.parametrize(
    ("filename", "content"),
    [
        pytest.param("identity.json", '{"label": "legacy"}\n', id="configuration"),
        pytest.param("summons.log", "200\tplanning-crane\tsummoned\n", id="history"),
        pytest.param("summons.log", "", id="empty-history"),
    ],
)
def test_auto_migrate_does_not_remove_a_legacy_destination_link_target(
    tmp_path, migration_profile, linked, filename, content
):
    import os

    from scripts.hook_helpers import auto_migrate_if_needed

    src = tmp_path / ".claude-sdd" / "buddy"
    src.mkdir(parents=True)
    source = src / filename
    source.write_text(content, encoding="utf-8")
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / filename
    if linked:
        target.symlink_to(source)
    else:
        os.link(source, target)

    auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert source.exists() == linked
    assert target.is_symlink() == linked
    assert target.read_text(encoding="utf-8") == content


def test_auto_migrate_keeps_legacy_histories_when_shared_log_points_to_one(
    tmp_path, migration_profile
):
    from scripts.hook_helpers import auto_migrate_if_needed

    a = tmp_path / ".claude" / "buddy" / "summons.log"
    b = tmp_path / ".claude-sdd" / "buddy" / "summons.log"
    event = "200\tplanning-crane\tsummoned\n"
    for path in (a, b):
        path.parent.mkdir(parents=True)
        path.write_text(event, encoding="utf-8")
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "summons.log"
    target.symlink_to(b)

    message = auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert a.read_text(encoding="utf-8") == event
    assert b.read_text(encoding="utf-8") == event
    assert target.readlink() == b
    assert list(a.parent.iterdir()) == [a]
    assert list(b.parent.iterdir()) == [b]
    assert message is None


@pytest.mark.parametrize(
    ("filename", "content"),
    [
        pytest.param("identity.json", '{"label": "legacy"}\n', id="configuration"),
        pytest.param("summons.log", "200\tplanning-crane\tsummoned\n", id="history"),
        pytest.param("summons.log", "", id="empty-history"),
    ],
)
def test_auto_migrate_rechecks_if_retained_data_is_still_outside_legacy_profiles(
    tmp_path, monkeypatch, migration_profile, filename, content
):
    from scripts import hook_helpers

    earlier = tmp_path / ".claude" / "buddy" / filename
    later = tmp_path / ".claude-sdd" / "buddy" / filename
    for path in (earlier, later):
        path.parent.mkdir(parents=True)
        path.write_text(content, encoding="utf-8")
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / filename
    target.write_text(content, encoding="utf-8")
    run = hook_helpers.migrate_global.run

    def redirect_before_cleanup(**kwargs):
        stats = run(**kwargs)
        target.unlink()
        target.symlink_to(later)
        return stats

    with monkeypatch.context() as patch:
        patch.setattr(hook_helpers.migrate_global, "run", redirect_before_cleanup)
        hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert target.readlink() == later
    assert earlier.read_text(encoding="utf-8") == content
    assert later.read_text(encoding="utf-8") == content
    assert list(earlier.parent.iterdir()) == [earlier]
    assert list(later.parent.iterdir()) == [later]


def test_auto_migrate_refuses_a_destination_inside_legacy_data(tmp_path, migration_profile):
    from scripts.hook_helpers import auto_migrate_if_needed

    src = _legacy_profile(tmp_path, ".claude-sdd")
    dest = src / "skills" / "shared-home"

    message = auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert "overlap" in message
    assert (src / "skills" / "codescout-pika" / "SKILL.md").read_text() == "pika\n"
    assert not dest.exists()


def test_auto_migrate_keeps_untransferred_links(tmp_path, migration_profile):
    from scripts.hook_helpers import auto_migrate_if_needed

    src = _legacy_profile(tmp_path, ".claude-sdd")
    dest = tmp_path / ".buddy"
    target = tmp_path / "linked-skills"
    target.mkdir()
    (target / "SKILL.md").write_text("linked skill\n")
    directory_link = src / "skills" / "linked"
    directory_link.symlink_to(target, target_is_directory=True)
    dangling_link = src / "skills" / "dangling"
    dangling_link.symlink_to(tmp_path / "not-present")

    auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert (dest / "skills" / "codescout-pika" / "SKILL.md").read_text() == "pika\n"
    assert directory_link.is_symlink()
    assert dangling_link.is_symlink()
    assert (directory_link / "SKILL.md").read_text() == "linked skill\n"
    assert auto_migrate_if_needed(home=tmp_path, dest=dest) is None


def test_auto_migrate_keeps_files_created_or_changed_after_copy(
    tmp_path, monkeypatch, migration_profile
):
    from scripts import hook_helpers

    src = _legacy_profile(tmp_path, ".claude-sdd")
    dest = tmp_path / ".buddy"
    skill = src / "skills" / "codescout-pika" / "SKILL.md"
    added = src / "skills" / "late.md"
    original_run = hook_helpers.migrate_global.run

    def edit_after_copy(**kwargs):
        stats = original_run(**kwargs)
        skill.write_text("updated after copy\n")
        added.write_text("appeared after copy\n")
        return stats

    monkeypatch.setattr(hook_helpers.migrate_global, "run", edit_after_copy)
    hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert (dest / "skills" / "codescout-pika" / "SKILL.md").read_text() == "pika\n"
    assert skill.read_text() == "updated after copy\n"
    assert added.read_text() == "appeared after copy\n"


def test_auto_migrate_rechecks_bytes_after_a_preview(tmp_path, migration_profile):
    import os

    from scripts import hook_helpers

    src = _legacy_profile(tmp_path, ".claude-sdd")
    identity = src / "identity.json"
    prefix = "x" * (128 * 1024)
    unchanged = json.dumps({"label": prefix + "v1"}) + "\n"
    edited = json.dumps({"label": prefix + "v2"}) + "\n"
    identity.write_text(unchanged)
    os.utime(identity, (1000, 1000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    current = dest / "identity.json"
    current.write_text(unchanged)
    os.utime(current, (2000, 2000))

    preview = hook_helpers.migrate_global.run(home=tmp_path, dest=dest, apply=False)
    assert preview["skipped"] == 1
    before = identity.stat()
    identity.write_text(edited)
    os.utime(identity, ns=(before.st_atime_ns, before.st_mtime_ns))
    after = identity.stat()
    assert (after.st_size, after.st_mtime_ns) == (before.st_size, before.st_mtime_ns)

    hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert current.read_text() == unchanged
    archive = dest / ".migration-backup" / ".claude-sdd" / "identity.json"
    assert archive.read_text() == edited
    assert not identity.exists()


def test_auto_migrate_keeps_source_when_match_is_replaced_during_comparison(
    tmp_path, monkeypatch, migration_profile
):
    import os

    from scripts import hook_helpers

    if os.name == "nt":
        pytest.skip("This test replaces a file whose read handle is still open.")
    src = _legacy_profile(tmp_path, ".claude-sdd")
    identity = src / "identity.json"
    identity.write_text('{"label": "old"}\n')
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_bytes(identity.read_bytes())
    original = target.stat()
    edit = dest / "edited.json"
    edit.write_text('{"label": "new"}\n')
    fstat = os.fstat

    def replace_after_open(fd):
        opened = fstat(fd)
        if (opened.st_dev, opened.st_ino) == (original.st_dev, original.st_ino) and edit.exists():
            edit.replace(target)
        return opened

    with monkeypatch.context() as patch:
        patch.setattr(hook_helpers.migrate_global.os, "fstat", replace_after_open)
        message = hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert target.read_text() == '{"label": "new"}\n'
    assert identity.read_text() == '{"label": "old"}\n'
    assert "changed during migration comparison" in message


@pytest.mark.parametrize("initial", ["duplicate", "absent", "older"])
@pytest.mark.parametrize("change", ["unchanged", "replace", "remove"])
def test_auto_migrate_rechecks_destination_before_cleanup(
    tmp_path, monkeypatch, migration_profile, initial, change
):
    import os

    from scripts import hook_helpers

    src = tmp_path / ".claude-sdd" / "buddy"
    src.mkdir(parents=True)
    identity = src / "identity.json"
    old = '{"label": "old"}\n'
    identity.write_text(old)
    os.utime(identity, (1000, 1000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    older = '{"label": "older destination"}\n'
    if initial == "duplicate":
        target.write_text(old)
    elif initial == "older":
        target.write_text(older)
        os.utime(target, (500, 500))
    run = hook_helpers.migrate_global.run
    new = '{"label": "new"}\n'

    observed = []

    def change_destination_after_migration(**kwargs):
        stats = run(**kwargs)
        observed.append((stats, target.read_text()))
        if change == "replace":
            edited = dest / "edited.json"
            edited.write_text(new)
            os.utime(edited, (2000, 2000))
            edited.replace(target)
        elif change == "remove":
            target.unlink()
        return stats

    with monkeypatch.context() as patch:
        patch.setattr(hook_helpers.migrate_global, "run", change_destination_after_migration)
        hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=dest)

    [(stats, published)] = observed
    expected_stat = {"duplicate": "skipped", "absent": "copied", "older": "conflicts"}[initial]
    assert stats[expected_stat] == 1
    assert published == old

    if change == "unchanged":
        assert not identity.exists()
        assert target.read_text() == old
        return

    assert identity.exists()
    assert identity.read_text() == old
    archives = dest / ".migration-backup"
    expected_backups = {older} if initial == "older" else set()
    assert {path.read_text() for path in archives.rglob("identity.json")} == expected_backups

    hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert not identity.exists()
    if change == "replace":
        assert target.read_text() == new
        expected_backups.add(old)
    else:
        assert target.read_text() == old
    assert {path.read_text() for path in archives.rglob("identity.json")} == expected_backups


@pytest.mark.parametrize("remove_archive", [False, True])
def test_auto_migrate_checks_backup_when_a_later_profile_replaces_a_copy(
    tmp_path, monkeypatch, migration_profile, remove_archive
):
    import os

    from scripts import hook_helpers

    earlier = tmp_path / ".claude-kat" / "buddy" / "identity.json"
    later = tmp_path / ".claude-sdd" / "buddy" / "identity.json"
    earlier.parent.mkdir(parents=True)
    later.parent.mkdir(parents=True)
    earlier.write_text("first legacy\n")
    later.write_text("newer legacy\n")
    os.utime(earlier, (1000, 1000))
    os.utime(later, (2000, 2000))
    dest = tmp_path / ".buddy"
    target = dest / "identity.json"
    backup = dest / ".migration-backup" / ".claude-kat" / "identity.json"
    run = hook_helpers.migrate_global.run

    def change_backup_after_migration(**kwargs):
        stats = run(**kwargs)
        if remove_archive:
            backup.unlink()
        return stats

    with monkeypatch.context() as patch:
        patch.setattr(hook_helpers.migrate_global, "run", change_backup_after_migration)
        hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert target.read_text() == "newer legacy\n"
    assert not later.exists()
    assert earlier.exists() == remove_archive
    if remove_archive:
        assert earlier.read_text() == "first legacy\n"
        hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert not earlier.exists()
    assert backup.read_text() == "first legacy\n"


@pytest.mark.parametrize("change", ["append", "drop_entry", "remove"])
def test_auto_migrate_rechecks_imported_summons_before_cleanup(
    tmp_path, monkeypatch, migration_profile, change
):
    from scripts import hook_helpers
    from scripts.summons_history import append_event

    src = tmp_path / ".claude-sdd" / "buddy"
    src.mkdir(parents=True)
    legacy = src / "summons.log"
    imported = {"100\tdebugging-yeti\tsummoned", "200\tplanning-crane\tdismissed"}
    legacy.write_text("\n".join(sorted(imported)) + "\n", encoding="utf-8")
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "summons.log"
    resident = "50\tdocs-lotus-frog\tsummoned"
    target.write_text(resident + "\n", encoding="utf-8")
    monkeypatch.setenv("BUDDY_HOME", str(dest))
    run = hook_helpers.migrate_global.run
    observed = []

    def change_history_after_migration(**kwargs):
        stats = run(**kwargs)
        observed.append(set(target.read_text(encoding="utf-8").splitlines()))
        if change == "append":
            append_event("testing-snow-leopard", "summoned")
        elif change == "drop_entry":
            remaining = {resident, min(imported)}
            target.write_text("\n".join(sorted(remaining)) + "\n", encoding="utf-8")
        else:
            target.unlink()
        return stats

    with monkeypatch.context() as patch:
        patch.setattr(hook_helpers.migrate_global, "run", change_history_after_migration)
        hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert observed == [imported | {resident}]
    if change == "append":
        assert not legacy.exists()
        lines = set(target.read_text(encoding="utf-8").splitlines())
        assert imported | {resident} <= lines
        assert any(line.endswith("\ttesting-snow-leopard\tsummoned") for line in lines)
        return

    assert legacy.exists()
    assert set(legacy.read_text(encoding="utf-8").splitlines()) == imported

    hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert not legacy.exists()
    expected = imported | {resident} if change == "drop_entry" else imported
    assert set(target.read_text(encoding="utf-8").splitlines()) == expected


@pytest.mark.parametrize("change", ["replace", "remove"])
def test_auto_migrate_retries_if_retained_destination_changes_during_backup(
    tmp_path, monkeypatch, migration_profile, change
):
    import os

    from scripts import hook_helpers

    src = _legacy_profile(tmp_path, ".claude-sdd")
    identity = src / "identity.json"
    legacy_text = '{"label": "legacy"}\n'
    identity.write_text(legacy_text)
    os.utime(identity, (2000, 2000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_text('{"label": "newer destination"}\n')
    os.utime(target, (3000, 3000))
    edit = dest / "edited.json"
    if change == "replace":
        edit.write_text('{"label": "older edit"}\n')
        os.utime(edit, (1000, 1000))

    archive = hook_helpers.migrate_global._archive_conflict

    def change_destination_after_backup(*args, **kwargs):
        result = archive(*args, **kwargs)
        if change == "replace":
            edit.replace(target)
        else:
            target.unlink()
        return result

    with monkeypatch.context() as patch:
        patch.setattr(hook_helpers.migrate_global, "_archive_conflict", change_destination_after_backup)
        message = hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert identity.exists(), message
    assert identity.read_text() == legacy_text
    assert "auto-migration failed" in message
    backup = dest / ".migration-backup" / ".claude-sdd" / "identity.json"
    assert backup.read_text() == legacy_text
    if change == "replace":
        assert target.read_text() == '{"label": "older edit"}\n'
    else:
        assert not target.exists()

    hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=dest)

    assert target.read_text() == legacy_text
    assert not identity.exists()


def test_auto_migrate_preserves_unknown_files(tmp_path, migration_profile):
    from scripts.hook_helpers import auto_migrate_if_needed
    src = _legacy_profile(tmp_path, ".claude-sdd")
    (src / "notes.txt").write_text("keep me\n")
    auto_migrate_if_needed(home=tmp_path, dest=tmp_path / ".buddy")
    assert (src / "notes.txt").read_text() == "keep me\n"  # survived
    assert not (src / "skills").exists()  # known artifact gone
    assert src.exists()  # buddy dir kept (not empty)


def test_auto_migrate_failure_leaves_sources(tmp_path, monkeypatch, migration_profile):
    from scripts import hook_helpers
    src = _legacy_profile(tmp_path, ".claude-sdd")

    def boom(**kwargs):
        raise RuntimeError("disk full")
    monkeypatch.setattr(hook_helpers.migrate_global, "run", boom)
    line = hook_helpers.auto_migrate_if_needed(home=tmp_path, dest=tmp_path / ".buddy")
    assert (src / "skills").exists()  # nothing deleted
    assert isinstance(line, str) and "failed" in line


def test_auto_migrate_skips_when_locked(tmp_path, migration_profile):
    import fcntl
    from scripts.hook_helpers import auto_migrate_if_needed
    _legacy_profile(tmp_path, ".claude-sdd")
    dest = tmp_path / ".buddy"
    dest.mkdir(parents=True)
    # Hold the lock from this process via a separate fd.
    held = open(dest / ".migrate.lock", "w")
    fcntl.flock(held, fcntl.LOCK_EX | fcntl.LOCK_NB)
    try:
        assert auto_migrate_if_needed(home=tmp_path, dest=dest) is None
    finally:
        fcntl.flock(held, fcntl.LOCK_UN)
        held.close()
