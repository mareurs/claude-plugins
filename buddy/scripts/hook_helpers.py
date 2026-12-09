"""Hook event handlers that mutate state.json.

Each handler is called by the hook dispatcher (hooks/hook_dispatch.py), which
passes the Claude Code hook event JSON. All handlers are silent on failure.
"""
import fnmatch
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

try:
    import fcntl  # POSIX advisory file locks
except ImportError:  # Windows has no fcntl
    fcntl = None

from scripts.state import load_state, save_state
from scripts.narrative import append_entry, read_narrative
from scripts.judge_worker import format_action_entry
from scripts import buddy_paths
from scripts import migrate_global

MAX_RECENT_ERRORS = 10

_SESSION_SCOPED_FIELDS = {
    "session_start_ts",
    "prompt_count",
    "tool_call_count",
    "recent_errors",
    "idle_ts",
    "context_pct",
    "last_test_result",
    "cs_tool_call_count",
}



PLAN_TOOL_PATH_KEYS = {
    "Edit": "file_path",
    "Write": "file_path",
    "Read": "file_path",
    "NotebookEdit": "file_path",
    "mcp__codescout__read_file": "path",
    "mcp__codescout__read_markdown": "path",
    "mcp__codescout__edit_file": "path",
    "mcp__codescout__create_file": "path",
    "mcp__codescout__edit_code": "path",
    "mcp__codescout__edit_markdown": "path",
}

DEFAULT_PLAN_GLOBS = "docs/superpowers/plans/*.md:docs/superpowers/specs/*.md"


# Artifacts migrate_global knows how to merge; detection + deletion key on these.
_MIGRATE_ARTIFACTS = ("skills", "memory", "summons.log", "identity.json")


def _pending_migration_sources(home: Path, dest: Path) -> list[Path]:
    """Return each <home>/<profile>/buddy dir that still holds a migratable
    artifact (skills/, memory/, summons.log, identity.json). Keying on the
    artifacts — not merely the buddy dir's existence — means detection goes
    false once they are deleted, even if unrelated files linger."""
    out: list[Path] = []
    for buddy in migrate_global.legacy_buddy_dirs(home, dest):
        if any((buddy / a).exists() for a in _MIGRATE_ARTIFACTS):
            out.append(buddy)
    return out


def _try_exclusive_lock(handle) -> bool:
    """Non-blocking exclusive advisory lock on an open file handle.

    True if acquired, False if another process holds it. Cross-platform:
    fcntl.flock on POSIX, msvcrt.locking on Windows. Releases on handle close.
    """
    if fcntl is not None:
        try:
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return True
        except OSError:
            return False
    try:
        import msvcrt

        msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        return True
    except OSError:
        return False


def _spawn_detached_worker(args, *, cwd, env) -> None:
    """Fire-and-forget a detached background worker, cross-platform.

    POSIX starts a new session (setsid); Windows uses DETACHED_PROCESS +
    CREATE_NEW_PROCESS_GROUP. Best-effort: silent on failure.
    """
    kwargs = {
        "cwd": cwd,
        "env": env,
        "stdout": subprocess.DEVNULL,
        "stderr": subprocess.DEVNULL,
    }
    if os.name == "nt":
        kwargs["creationflags"] = (
            subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP
        )
    else:
        kwargs["start_new_session"] = True
    try:
        subprocess.Popen(args, **kwargs)
    except Exception:
        pass


def auto_migrate_if_needed(home: Path | None = None, dest: Path | None = None) -> str | None:
    """Detect leftover per-profile global buddy state and migrate it into the
    unified home, then delete the migrated source artifacts. Returns a one-line
    summary (or warning) for the hook to print, or None when there's nothing to
    do, another instance is handling it, or automatic migration is disabled.

    Never raises — a SessionStart hook must not break on migration failure.
    """
    # Keep the emergency veto for existing launches that rely on it.
    if os.environ.get("BUDDY_NO_AUTO_MIGRATE"):
        return None
    try:
        (buddy_paths.hook_profile_dir() / "buddy-auto-migrate-off").lstat()
    except FileNotFoundError:
        pass
    except (OSError, RuntimeError, ValueError):
        # Skip cleanup if we cannot establish whether the opt-out is set.
        return None
    else:
        return None

    home = home or Path.home()
    dest = dest or buddy_paths.global_root()

    try:
        sources = _pending_migration_sources(home, dest)
        if not sources:
            return None
        dest.mkdir(parents=True, exist_ok=True)
        # .migrate.lock is left on disk deliberately: deleting a flock'd file
        # invites an unlink/reacquire race (two instances lock different inodes).
        # A stable 0-byte sentinel is the safe choice.
        with open(dest / ".migrate.lock", "w") as lock:
            if not _try_exclusive_lock(lock):
                return None  # another CC instance is migrating
            stats = migrate_global.run(home=home, dest=dest, apply=True)
            merged_sources = set(stats["sources"])
            sources = [src for src in sources if str(src) in merged_sources]
            if not sources:
                return None
            for src in sources:
                for tree in ("skills", "memory"):
                    p = src / tree
                    if p.is_dir():
                        shutil.rmtree(p)
                for fname in ("summons.log", "identity.json"):
                    p = src / fname
                    if p.is_file():
                        p.unlink()
                try:
                    src.rmdir()  # only succeeds if now empty
                except OSError:
                    pass
        return (f"→ buddy: migrated {stats['copied']} file(s) from "
                f"{len(sources)} profile(s) into {dest}; removed legacy dirs")
    except Exception as e:  # noqa: BLE001 - hook must never raise
        return (f"→ buddy: auto-migration failed ({e}); legacy dirs left "
                f"in place — run scripts/migrate-global-to-home.py --apply")


def _matches_plan_glob(rel_path: str) -> bool:
    """Match a relative path against the profile's plan globs."""
    try:
        marker = buddy_paths.hook_profile_dir() / "buddy-plan-globs"
        raw = marker.read_text(encoding="utf-8").strip()
    except (OSError, RuntimeError, ValueError):
        raw = ""
    if len(raw.splitlines()) != 1:
        raw = ""
    globs = [glob for part in raw.split(":") if (glob := part.strip())]
    return any(fnmatch.fnmatchcase(rel_path, glob) for glob in (globs or DEFAULT_PLAN_GLOBS.split(":")))


def detect_plan_touch(event: dict, project_root: Path) -> str | None:
    """Return a project-relative plan path if this tool event touched one.

    Returns None for any unknown tool, missing path, path outside project,
    or path that does not match the profile's plan globs.
    """
    try:
        tool = event.get("tool_name", "")
        key = PLAN_TOOL_PATH_KEYS.get(tool)
        if not key:
            return None
        path_str = (event.get("tool_input") or {}).get(key)
        if not path_str:
            return None
        p = Path(path_str)
        if p.is_absolute():
            try:
                p = p.relative_to(project_root)
            except ValueError:
                return None  # path outside project
        rel = str(p)
        if not _matches_plan_glob(rel):
            return None
        return rel
    except Exception:
        return None


def handle_session_start(
    event: dict,
    path: Path,
    narrative_path: Path | None = None,
    verdicts_path: Path | None = None,
) -> None:
    try:
        state = load_state(path)
        ts = int(event.get("timestamp") or 0)
        incoming_sid = event.get("session_id", "")
        # SessionStart carries a "source" field: startup | resume | clear | compact.
        # Only "startup" events can originate from a subagent; resume/clear/compact
        # are user-initiated on the same session and must always reset signals.
        source = event.get("source", "startup")
        stored_sid = state.get("current_session_id", "")
        prev_start_ts = int(state["signals"].get("session_start_ts", 0))

        # A subagent's own lifecycle event — mutate nothing belonging to the parent.
        #
        # `agent_id` is present ONLY when the hook fires from inside a subagent, and
        # CC's hook input schema is explicit that it is the discriminator: "Use this
        # field (not agent_type) to distinguish subagents." It is also
        # source-independent, which the `is_subagent` heuristic below is not: a
        # subagent's COMPACTION arrives as source="compact" carrying the PARENT's
        # session_id, so every id and timing check below reads it as the parent
        # compacting its own session and performs a full signal reset plus a
        # specialist release — with a dismissal notice the user never earned.
        # Verified against the 2.1.252 dispatcher, which gates the compact-time
        # SessionStart only on `agentType==="subagent" && delegatedObservation`, so
        # an ordinary subagent falls through and fires it.
        # See docs/issues/archive/2026-09-01-subagent-compaction-fires-parent-session-compact.md
        #
        # `startup` is deliberately excluded: a subagent startup carries its OWN
        # session_id, and the heuristic below is meant to clear that subagent's own
        # narrative/verdict files. Routing startup here would leak those.
        if str(event.get("agent_id") or "").strip() and source != "startup":
            try:
                trace_root = buddy_paths.resolve_project_root(event.get("cwd")) / ".buddy"
                trace_root.mkdir(parents=True, exist_ok=True)
                with (trace_root / ".session-start-trace.log").open("a") as f:
                    f.write(
                        f"{ts}\tsource={source}\tsid={incoming_sid}"
                        f"\tagent_id={event.get('agent_id')}"
                        f"\tSKIPPED=subagent-scoped-event\n"
                    )
            except Exception:
                pass
            return

        # Subagent guard. `agent_id` is authoritative and unbounded in time — CC's
        # hook schema: "Present only when the hook fires from within a subagent".
        # The timing heuristic below remains as the FALLBACK for builds that do not
        # send the field, but it cannot stand alone: it requires
        # `ts - prev_start_ts < 600`, so a subagent dispatched eleven minutes into a
        # long session was read as a brand-new top-level session and reset the
        # parent's signals.
        # Only clear the subagent's own session files; leave parent signals alone.
        from_subagent = bool(str(event.get("agent_id") or "").strip())
        is_subagent = (
            (from_subagent and source == "startup")
            or (
                source == "startup"
                and stored_sid
                and incoming_sid
                and incoming_sid != stored_sid
                and ts - prev_start_ts < 600
            )
        )
        if is_subagent:
            if narrative_path:
                try:
                    narrative_path.unlink(missing_ok=True)
                except Exception:
                    pass
            if verdicts_path:
                from scripts.verdicts import clear_verdicts
                clear_verdicts(verdicts_path)
                try:
                    clear_verdicts(verdicts_path.parent / "cs_verdicts.json")
                except Exception:
                    pass
                try:
                    (verdicts_path.parent / "cs_tool_log.jsonl").unlink(missing_ok=True)
                except Exception:
                    pass
            return

        # Real new top-level session (startup with gap, resume, clear, compact) —
        # full signal reset.
        state["current_session_id"] = incoming_sid
        for field in _SESSION_SCOPED_FIELDS:
            if field == "recent_errors":
                state["signals"][field] = []
            elif field == "last_test_result":
                state["signals"][field] = None
            elif field == "session_start_ts":
                state["signals"][field] = ts
            elif field == "idle_ts":
                state["signals"][field] = ts
            else:
                state["signals"][field] = 0

        # Clear judge signals
        state["signals"]["judge_verdict"] = None
        state["signals"]["judge_severity"] = None
        state["signals"]["judge_block_count"] = 0
        state["signals"]["judge_last_ts"] = 0

        # Clear codescout judge signals
        state["signals"]["cs_judge_verdict"] = None
        state["signals"]["cs_judge_severity"] = None
        state["signals"]["cs_active_project"] = None

        state["signals"]["root_cwd"] = ""

        # Specialist handling on resume/compact. Specialists are persona
        # instructions the model loaded via `Read` of SKILL.md, so they live in
        # the conversation transcript — NOT as Skill-tool skills.
        #   - resume / fork: the transcript is restored, so the bodies are already
        #     present. Re-injecting would duplicate them. Carry active_specialists
        #     forward (statusline continuity), emit nothing. `fork` belongs here on
        #     the schema's own evidence: `seconds_since_last_response` and
        #     `context_tokens` are both documented "resume/fork: ... the resumed
        #     transcript's last response", so a fork has one.
        #   - compact: history is summarized, so the verbatim bodies are gone.
        #     Release the specialists (drop from active_specialists → statusline)
        #     and tell the user to re-summon manually. Reconnaissance is the one
        #     exception: re-injected when codescout is the backend.
        carried_specialists: list[str] = []
        dismissed_specialists: list[str] = []
        recon_reload = False
        prev_sid = os.environ.get("BUDDY_PREV_SID", "").strip()
        if source == "compact":
            # A compaction keeps the session id (Claude Code 2.1.332: the compact event
            # carries the id of the session that compacted). BUDDY_PREV_SID is the
            # last-writer pointer of `.buddy/.current_session_id`, so on compact it names a
            # PEER; the compacting session is its own previous session.
            prev_sid = incoming_sid
        if source in ("resume", "compact", "fork"):
            # event.cwd may be missing on some CC builds; fall back to the
            # process cwd (bash hook inherits it from CC's launch dir). Without
            # this, project_root collapses to Path("") and the .codescout
            # detect below resolves relative to whatever cwd python landed in.
            project_root = buddy_paths.resolve_project_root(event.get("cwd"))
            if prev_sid and prev_sid != incoming_sid:
                prev_state_path = project_root / ".buddy" / prev_sid / "state.json"
                if prev_state_path.is_file():
                    prev_state = load_state(prev_state_path)
                    carried_specialists = list(prev_state.get("active_specialists", []) or [])
                    if carried_specialists:
                        state["active_specialists"] = carried_specialists
                    state["parent_sid"] = prev_sid
            else:
                carried_specialists = list(state.get("active_specialists", []) or [])

            # Reconnaissance is re-injected (the sole auto-reload) when
            # codescout-companion is the backend. Detect via the onboarding
            # convention (.codescout/project.toml), matching detect.py's
            # _find_project_dir resolution. (We avoid the .buddy/$SID/recon-loaded
            # marker because hook ordering is alphabetical: buddy runs before
            # codescout-companion, so the marker isn't present yet.)
            cs_project_dir = project_root / ".codescout"
            recon_reload = (cs_project_dir / "project.toml").is_file()

            if source == "compact":
                # Released = everything summoned except recon (recon is
                # re-injected, not dismissed). Clear them from state so they
                # leave the statusline; the user re-summons manually.
                dismissed_specialists = [
                    s for s in carried_specialists if s != "reconnaissance"
                ]
                state["active_specialists"] = []

        save_state(path, state)

        # Diagnostic trace (one line per SessionStart). Helps debug reload
        # failures where the reload block omits expected specialists.
        # Truncate file when it grows past 200 lines so it stays small.
        try:
            trace_root = buddy_paths.resolve_project_root(event.get("cwd")) / ".buddy"
            trace_root.mkdir(parents=True, exist_ok=True)
            trace_path = trace_root / ".session-start-trace.log"
            cs_dir = buddy_paths.resolve_project_root(event.get("cwd")) / ".codescout"
            plugin_root_env_dbg = os.environ.get("CLAUDE_PLUGIN_ROOT") or ""
            plugin_root_dbg = Path(__file__).resolve().parent.parent
            recon_skill_dbg = "-"
            try:
                from scripts.reload import find_skill_md as _fsm
                hit = _fsm(
                    "reconnaissance",
                    plugin_root=plugin_root_dbg,
                    project_root=buddy_paths.resolve_project_root(event.get("cwd")),
                )
                recon_skill_dbg = str(hit) if hit else "NONE"
            except Exception as e:
                recon_skill_dbg = f"ERR:{type(e).__name__}"
            trace_line = (
                f"{ts}\tsource={source}\tsid={incoming_sid}"
                f"\tprev={prev_sid or '-'}\tevent_cwd={event.get('cwd') or '-'}"
                f"\tcs_dir={cs_dir}\tcs_toml={(cs_dir / 'project.toml').is_file()}"
                f"\tplugin_root_env={'Y' if plugin_root_env_dbg else 'N'}"
                f"\tplugin_root={plugin_root_dbg}"
                f"\trecon_skill={recon_skill_dbg}"
                f"\tcarried={','.join(carried_specialists) or '-'}\n"
            )
            if trace_path.is_file():
                lines = trace_path.read_text().splitlines()
                if len(lines) > 200:
                    trace_path.write_text("\n".join(lines[-150:]) + "\n")
            with trace_path.open("a") as f:
                f.write(trace_line)
        except Exception:
            pass

        # Emit context blocks to stdout (CC appends them to the new session).
        # Specialists are never auto-reloaded: on resume their bodies are already
        # in the restored transcript; on compact they are released with a dismissal
        # notice and re-summoned manually. Reconnaissance is the one exception —
        # re-injected on compact when codescout is the backend.
        if source == "compact":
            try:
                import sys as _sys
                from scripts.reload import render_reload_block, render_dismissal_notice
                # Always self-locate via __file__. CC's CLAUDE_PLUGIN_ROOT can
                # arrive as just the plugin slug ("buddy") rather than a full
                # path (observed 2026-05-20 trace log); trusting it broke
                # _sister_plugin_candidates which needs an absolute cache path.
                # hook_helpers.py is reliably at <plugin_root>/scripts/.
                plugin_root = Path(__file__).resolve().parent.parent
                project_root = buddy_paths.resolve_project_root(event.get("cwd"))
                # The dismissal notice is rendered FIRST so its length can be
                # reserved out of the reload block's budget. CC caps a hook's
                # TOTAL stdout, not either message, so sizing the block against
                # the bare cap while also writing this could push the sum over.
                # Output order is unchanged: block, then notice.
                notice = ""
                if dismissed_specialists:
                    notice = render_dismissal_notice(
                        dismissed_specialists,
                        new_sid=incoming_sid,
                        prev_sid=prev_sid,
                        source=source,
                    )
                if recon_reload:
                    block = render_reload_block(
                        ["reconnaissance"],
                        new_sid=incoming_sid,
                        prev_sid=prev_sid,
                        source=source,
                        plugin_root=plugin_root,
                        project_root=project_root,
                        reserved=len(notice) + 1,  # +1 for the trailing newline
                    )
                    if block:
                        _sys.stdout.write(block + "\n")
                if notice:
                    _sys.stdout.write(notice + "\n")
            except Exception:
                pass

        # Clear narrative and verdicts for new session
        if narrative_path:
            try:
                narrative_path.unlink(missing_ok=True)
            except Exception:
                pass
        if verdicts_path:
            from scripts.verdicts import clear_verdicts
            clear_verdicts(verdicts_path)
            try:
                clear_verdicts(verdicts_path.parent / "cs_verdicts.json")
            except Exception:
                pass
            try:
                (verdicts_path.parent / "cs_tool_log.jsonl").unlink(missing_ok=True)
            except Exception:
                pass
    except Exception:
        pass


def handle_post_tool_use(event: dict, path: Path) -> None:
    try:
        state = load_state(path)
        sig = state["signals"]

        sig["tool_call_count"] = int(sig.get("tool_call_count", 0)) + 1

        tool_name = event.get("tool_name", "")
        ts = int(event.get("timestamp") or 0)

        if tool_name in ("Edit", "Write", "NotebookEdit"):
            sig["last_edit_ts"] = ts

        if tool_name == "Bash":
            command = (event.get("tool_input") or {}).get("command", "")
            if re.search(r"\bgit\s+commit\b", command):
                sig["last_commit_ts"] = ts
            if _looks_like_test_run(command):
                result = _parse_test_result(event.get("tool_output", ""), ts)
                if result:
                    sig["last_test_result"] = result

        error = event.get("tool_error")
        if error:
            sig["recent_errors"].append(
                {"ts": ts, "tool": tool_name, "error": str(error)[:200]}
            )
            if len(sig["recent_errors"]) > MAX_RECENT_ERRORS:
                sig["recent_errors"] = sig["recent_errors"][-MAX_RECENT_ERRORS:]

        save_state(path, state)

        # Codescout tool usage observer — covers both codescout MCP calls and
        # Bash (for native-tool-on-source heuristic). Bash takes a fast path
        # inside handle_cs_tool_use (heuristics only, no log/count/judge).
        if tool_name.startswith("mcp__codescout__") or tool_name == "Bash":
            session_id = event.get("session_id", "unknown")
            # Use event["cwd"] directly — not state.signals.root_cwd.
            # root_cwd is a shared global signal overwritten by every concurrent
            # session; using it here causes cross-session path corruption.
            # pre-tool-use.sh and session-start.sh both use event["cwd"], so
            # using the same source here keeps all three hooks on the same path.
            session_dir = buddy_paths.resolve_project_root(event.get("cwd")) / ".buddy" / session_id
            handle_cs_tool_use(event, session_dir, path, session_id)
    except Exception:
        pass


def _cs_heuristics_enabled() -> bool:
    try:
        return not (buddy_paths.hook_profile_dir() / "buddy-cs-heuristics-off").is_file()
    except (OSError, RuntimeError, ValueError):
        return True


def handle_cs_tool_use(
    event: dict,
    session_dir: Path,
    state_path: Path,
    session_id: str,
) -> None:
    """Handle codescout MCP tool calls: log, heuristics, async judge spawn.

    Called from handle_post_tool_use for mcp__codescout__* tools AND Bash.
    Bash events take the fast path: heuristics only, no log/count/judge spawn.
    """
    try:
        from scripts.cs_heuristics import check as cs_check, is_workspace_activate

        tool_name = event.get("tool_name", "")
        heuristics_enabled = _cs_heuristics_enabled()

        # ── Bash fast path: heuristics only ────────────────────────────────
        if tool_name == "Bash":
            if heuristics_enabled:
                state = load_state(state_path)
                root_cwd = state["signals"].get("root_cwd", "")
                correction = cs_check(event, [], root_cwd=root_cwd)
                if correction:
                    import json as _json
                    print(_json.dumps({
                        "hookSpecificOutput": {
                            "hookEventName": "PostToolUse",
                            "additionalContext": f"[cs-hint] {correction}",
                        },
                    }))
            return

        # ── Codescout tool path: log + heuristics + count + judge spawn ─────
        from scripts.cs_tool_log import append_entry as cs_append, summarize_args

        tool_input = event.get("tool_input") or {}
        # "buffered" when run_command returned an output_id handle — used by
        # _check_ignored_buffer_ref to avoid false positives from commands
        # whose *input* text happens to contain "@cmd_" (e.g. grep patterns).
        _response = event.get("tool_response") or {}
        if event.get("tool_error"):
            outcome = "error"
        elif isinstance(_response, dict) and "output_id" in _response:
            outcome = "buffered"
        else:
            outcome = "ok"

        # 1. Append to cs tool log (returns full log for heuristic look-back)
        cs_log_path = session_dir / "cs_tool_log.jsonl"
        session_log = cs_append(
            cs_log_path,
            tool=tool_name,
            args_summary=summarize_args(tool_input),
            outcome=outcome,
        )

        # Load state once — used by both heuristics (root_cwd) and step 3.
        state = load_state(state_path)
        sig = state["signals"]

        # 2. Run heuristics (sync) — inject correction into conversation via
        #    Claude Code's hookSpecificOutput.additionalContext mechanism.
        #    Plain print() is ignored; JSON output is required for injection.
        if heuristics_enabled:
            root_cwd = sig.get("root_cwd", "")
            correction = cs_check(event, session_log, root_cwd=root_cwd)
            if correction:
                import json as _json
                print(_json.dumps({
                    "hookSpecificOutput": {
                        "hookEventName": "PostToolUse",
                        "additionalContext": f"[cs-hint] {correction}",
                    },
                }))

        # 3. Track cs_active_project.
        #    The authoritative project root comes from tool_response["project_root"],
        #    not event["cwd"] (which is the CC process CWD, often != project root).
        #    On the first workspace(action="activate") call, capture and store root_cwd.
        if is_workspace_activate(tool_name, tool_input):
            import os as _os
            path_arg = tool_input.get("path", "")
            resp_root = ""
            if isinstance(_response, dict):
                resp_root = _response.get("project_root", "")

            # Capture home project root from the workspace(activate) response.
            # Two triggers:
            # 1. path="." always means home — update root_cwd unconditionally
            # 2. First activation in session (root_cwd empty) — per Iron Law 5,
            #    the first activation IS the home project
            if resp_root and (path_arg == "." or not sig.get("root_cwd")):
                sig["root_cwd"] = resp_root

            home_cwd = sig.get("root_cwd") or event.get("cwd", "")
            is_home = (
                path_arg == "."
                or bool(
                    home_cwd
                    and path_arg
                    and _os.path.normpath(path_arg) == _os.path.normpath(home_cwd)
                )
                or bool(
                    resp_root
                    and home_cwd
                    and _os.path.normpath(resp_root) == _os.path.normpath(home_cwd)
                )
            )
            sig["cs_active_project"] = None if is_home else path_arg

        # 4. Increment cs_tool_call_count + maybe spawn judge
        sig["cs_tool_call_count"] = int(sig.get("cs_tool_call_count", 0)) + 1
        save_state(state_path, state)

        cs_judge_enabled = os.environ.get(
            "BUDDY_CS_JUDGE_ENABLED", "false",
        ) == "true"
        if not cs_judge_enabled:
            return

        interval = int(os.environ.get("BUDDY_CS_JUDGE_INTERVAL", "4"))
        count = sig["cs_tool_call_count"]
        if count > 0 and count % interval == 0:
            cs_verdicts_path = session_dir / "cs_verdicts.json"
            project_root = session_dir.parent.parent  # .buddy/<sid> → project
            plugin_root = str(Path(__file__).parent.parent)
            _spawn_detached_worker(
                [
                    sys.executable, "-m", "scripts.cs_judge_worker",
                    str(cs_log_path),
                    str(cs_verdicts_path),
                    str(project_root),
                    session_id,
                ],
                cwd=plugin_root,
                env={**os.environ, "PYTHONPATH": plugin_root},
            )
    except Exception:
        pass


def handle_user_prompt_submit(event: dict, path: Path) -> None:
    try:
        state = load_state(path)
        sig = state["signals"]
        ts = int(event.get("timestamp") or 0)
        sig["prompt_count"] = int(sig.get("prompt_count", 0)) + 1
        sig["idle_ts"] = ts
        save_state(path, state)
    except Exception:
        pass


def _looks_like_test_run(command: str) -> bool:
    patterns = (
        r"\bpytest\b", r"\bcargo\s+test\b", r"\bgo\s+test\b",
        r"\bnpm\s+test\b", r"\byarn\s+test\b", r"\bjest\b",
        r"\bvitest\b", r"\bunittest\b",
    )
    return any(re.search(p, command) for p in patterns)


def _parse_test_result(output: str, ts: int):
    """Best-effort test-result parse. Looks for 'N passed, M failed' style lines."""
    m = re.search(r"(\d+)\s+passed.*?(\d+)\s+failed", output, re.IGNORECASE)
    if m:
        return {"ts": ts, "passed": int(m.group(1)), "failed": int(m.group(2))}
    m = re.search(r"(\d+)\s+failed", output, re.IGNORECASE)
    if m:
        return {"ts": ts, "passed": 0, "failed": int(m.group(1))}
    return None


def accumulate_narrative(
    event: dict,
    narrative_path: Path,
    project_root: Path,
    session_id: str,
) -> None:
    """Append a narrative entry and maybe spawn the judge worker."""
    try:
        action_text = format_action_entry(event)
        append_entry(narrative_path, "action", action_text)

        # Plan-focus auto-detection (silent on failure)
        try:
            from scripts.state import save_active_plan
            import time as _time
            touched = detect_plan_touch(event, project_root)
            if touched:
                save_active_plan(
                    session_dir=narrative_path.parent,
                    path=touched,
                    source="auto",
                    now=int(_time.time()),
                )
        except Exception:
            pass

        # Check if we should spawn the judge
        judge_enabled = os.environ.get("BUDDY_JUDGE_ENABLED", "false") == "true"
        if not judge_enabled:
            return

        interval = int(os.environ.get("BUDDY_JUDGE_INTERVAL", "5"))
        entry_count = len(read_narrative(narrative_path))
        if entry_count > 0 and entry_count % interval == 0:
            verdicts_path = narrative_path.parent / "verdicts.json"
            state_path = project_root / ".buddy" / session_id / "state.json"
            plugin_root = str(Path(__file__).parent.parent)
            _spawn_detached_worker(
                [
                    sys.executable, "-m", "scripts.judge_worker",
                    str(narrative_path),
                    str(verdicts_path),
                    str(project_root),
                    session_id,
                    str(state_path),
                ],
                cwd=plugin_root,
                env={**os.environ, "PYTHONPATH": plugin_root},
            )
    except Exception:
        pass


def load_judge_env(plugin_root, *, override: bool = False) -> None:
    """Load hooks/judge.env (KEY=VALUE, optional `export`) into os.environ.

    Cross-platform replacement for the bash `. judge.env` step. With
    override=False (default) a variable already present in the environment is
    left untouched, so a caller/test that set BUDDY_* wins over the file —
    matching the precedence the pre-tool-use wrapper took pains to preserve.
    Resolves the one `${VAR:-default}` form used in judge.env; does not do
    general shell expansion. Best-effort: never raises.
    """
    env_file = Path(plugin_root) / "hooks" / "judge.env"
    if not env_file.is_file():
        return
    try:
        text = env_file.read_text()
    except OSError:
        return
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        if line.startswith("export "):
            line = line[len("export "):]
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if not key:
            continue
        if len(val) >= 2 and val[0] == val[-1] and val[0] in ("'", '"'):
            val = val[1:-1]
        m = re.fullmatch(r"\$\{(\w+):-(.*)\}", val)
        if m:
            val = os.environ.get(m.group(1), m.group(2))
        if not override and key in os.environ:
            continue
        os.environ[key] = val