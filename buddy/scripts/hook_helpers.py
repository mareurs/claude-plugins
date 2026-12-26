"""Hook event handlers that mutate state.json.

Each handler is called by the hook dispatcher (hooks/hook_dispatch.py), which
passes the Claude Code hook event JSON. All handlers are silent on failure.
"""
import fnmatch
import json
import os
import re
from pathlib import Path

from scripts.state import load_state, save_state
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
        with migrate_global.migration_lock(dest) as locked:
            if not locked:
                return None
            stats = migrate_global.run(home=home, dest=dest, apply=True)
            processed_files = stats["processed_files"]
            cleaned_sources = sum(
                migrate_global.cleanup_migrated_source(
                    src,
                    processed_files[src],
                    retained_files=stats["retained_files"],
                    legacy_roots=stats["legacy_roots"],
                )
                for src in sources if src in processed_files
            )
            migrated = stats["copied"] + stats["replaced"]
            history_added = stats["history_added"]
            if not (cleaned_sources or migrated or stats["backups"] or history_added):
                return None
        summary = f"→ buddy: migrated {migrated} file(s) into {dest}, "
        if history_added:
            summary += f"imported {history_added} summons event(s), "
        return summary + f"cleaned migrated entries in {cleaned_sources} profile(s)"
    except Exception as e:  # noqa: BLE001 - hook must never raise
        return (f"→ buddy: auto-migration failed ({e}); remaining legacy entries "
                f"left in place — run scripts/migrate-global-to-home.py --apply")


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


def handle_session_start(event: dict, path: Path) -> None:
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
        # tool log. Routing startup here would leak it.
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
            try:
                (path.parent / "cs_tool_log.jsonl").unlink(missing_ok=True)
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

            # Reconnaissance is re-injected (the sole auto-reload) when this session
            # loaded it and codescout-companion is the backend. Detect via the onboarding
            # convention (.codescout/project.toml), matching detect.py's
            # _find_project_dir resolution. (We avoid the .buddy/$SID/recon-loaded
            # marker because hook ordering is alphabetical: buddy runs before
            # codescout-companion, so the marker isn't present yet.)
            cs_project_dir = project_root / ".codescout"
            from scripts.skill_ledger import loaded_skills, scan_from_event
            scan_from_event(event)  # the ledger is otherwise a prompt behind
            recon_reload = (cs_project_dir / "project.toml").is_file() and (
                "reconnaissance" in carried_specialists
                or any(
                    skill.split(":")[-1] == "reconnaissance"
                    for skill in loaded_skills(project_root, prev_sid or incoming_sid)
                )
            )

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
        # re-injected on compact when the session had loaded it.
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

        # Clear the codescout tool log for the new session
        try:
            (path.parent / "cs_tool_log.jsonl").unlink(missing_ok=True)
        except Exception:
            pass
    except Exception:
        pass


def read_tool_result(event: dict) -> dict:
    """What a finished tool call answered: {"text", "json", "error"}.

    The shapes are those of buddy/tests/fixtures/payloads/ (captured from Claude Code):
      Bash:            tool_response {"stdout", "stderr", ...}
      an MCP tool:     tool_response [{"type": "text", "text": ...}]; Codex wraps the list in {"content": [...]}
      a failed call:   the event PostToolUseFailure, with `error` and no tool_response
    A codescout answer is JSON in the first text block; a refusal is {"ok": false, "error"}, a shell command that failed holds
    a non-zero `exit_code`. The OpenCode adapter sends `tool_output`, `tool_error` and the answer already parsed.
    No error: a call the user interrupted, and exit code 1 with no output (grep without a match, a false test).
    """
    response = event.get("tool_response")
    parsed, text = {}, event.get("tool_output") or ""
    if isinstance(response, dict) and isinstance(response.get("content"), list):
        response = response["content"]
    if isinstance(response, list):
        blocks = [b.get("text", "") for b in response if isinstance(b, dict) and b.get("type") == "text"]
        text = blocks[0] if blocks else ""
        if text.lstrip().startswith("{"):
            try:
                parsed = json.loads(text)
            except ValueError:
                parsed = {}
    elif isinstance(response, dict):
        parsed = response
    elif isinstance(response, str):
        text = text or response
    ran_shell = str(event.get("tool_name", "")).endswith("run_command")
    if "stdout" in parsed or "stderr" in parsed or (ran_shell and "exit_code" in parsed):
        text = f"{parsed.get('stdout') or ''}\n{parsed.get('stderr') or ''}"
    error = event.get("error") or event.get("tool_error")
    if not error and parsed.get("ok") is False:
        error = parsed.get("error") or "refused"
    if not error and parsed.get("exit_code") and ran_shell:
        error = f"Exit code {parsed['exit_code']}\n{text}"  # another tool can answer a file that holds this key
    if event.get("is_interrupt") or str(error or "").strip() == "Exit code 1":
        error = None
    return {"text": text or str(error or ""), "json": parsed, "error": error}


def handle_post_tool_use(event: dict, path: Path) -> None:
    try:
        state = load_state(path)
        sig = state["signals"]

        sig["tool_call_count"] = int(sig.get("tool_call_count", 0)) + 1

        tool_name = event.get("tool_name", "")
        ts = int(event.get("timestamp") or 0)
        if tool_name == "Skill":
            from scripts.skill_ledger import record_skill
            record_skill(event, ts)

        if tool_name in ("Edit", "Write", "NotebookEdit"):
            sig["last_edit_ts"] = ts

        result = read_tool_result(event)
        if tool_name in ("Bash", "mcp__codescout__run_command"):
            command = (event.get("tool_input") or {}).get("command", "")
            if re.search(r"\bgit\s+commit\b", command) and not result["error"] and not event.get("is_interrupt"):
                sig["last_commit_ts"] = ts
            if _looks_like_test_run(command):
                counted = result["json"]  # a buffered run holds the counts as numbers and no summary line
                if counted.get("type") == "test" and ("passed" in counted or "failed" in counted):
                    tests = {"ts": ts, "passed": int(counted.get("passed") or 0), "failed": int(counted.get("failed") or 0)}
                else:
                    tests = _parse_test_result(result["text"], ts)
                if tests:
                    sig["last_test_result"] = tests

        error = result["error"]
        if error:
            sig["recent_errors"].append(
                {"ts": ts, "tool": tool_name, "error": str(error)[:200]}
            )
            if len(sig["recent_errors"]) > MAX_RECENT_ERRORS:
                sig["recent_errors"] = sig["recent_errors"][-MAX_RECENT_ERRORS:]

        save_state(path, state)

        # Codescout tool usage observer — covers both codescout MCP calls and
        # Bash (for native-tool-on-source heuristic). Bash takes a fast path
        # inside handle_cs_tool_use (heuristics only, no log).
        if tool_name.startswith("mcp__codescout__") or tool_name == "Bash":
            session_id = event.get("session_id", "unknown")
            # Use event["cwd"] directly — not state.signals.root_cwd.
            # root_cwd is a shared global signal overwritten by every concurrent
            # session; using it here causes cross-session path corruption.
            # The post-tool-use and session-start hooks both use event["cwd"], so
            # using the same source here keeps both hooks on the same path.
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
    """Handle codescout MCP tool calls: log and sync heuristics.

    Called from handle_post_tool_use for mcp__codescout__* tools AND Bash.
    Bash events take the fast path: heuristics only, no log.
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
                            "hookEventName": event.get("hook_event_name") or "PostToolUse",
                            "additionalContext": f"[cs-hint] {correction}",
                        },
                    }))
            return

        # ── Codescout tool path: log + heuristics ───────────────────────────
        from scripts.cs_tool_log import append_entry as cs_append, summarize_args

        tool_input = event.get("tool_input") or {}
        result = read_tool_result(event)
        outcome = "error" if result["error"] else "ok"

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
                        "hookEventName": event.get("hook_event_name") or "PostToolUse",
                        "additionalContext": f"[cs-hint] {correction}",
                    },
                }))

        # 3. Track cs_active_project.
        #    The authoritative project root comes from the answer ("activated <name> at <root> · moved: …"),
        #    not event["cwd"] (which is the CC process CWD, often != project root).
        #    A subagent's activate moves only that subagent.
        #    On the first workspace(action="activate") call, capture and store root_cwd.
        if is_workspace_activate(tool_name, tool_input) and not event.get("agent_id"):
            import os as _os
            path_arg = tool_input.get("path", "")
            found = re.match(r"activated .*? at (/.*?) · moved:", result["text"])
            resp_root = result["json"].get("project_root") or (found[1] if found else "")

            # Capture home project root from the workspace(activate) response.
            # Two triggers:
            # 1. path="." always means home — update root_cwd unconditionally
            # 2. First activation in session (root_cwd empty) — the first
            #    activation IS the home project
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

        # 4. Persist root_cwd / cs_active_project.
        save_state(state_path, state)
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
    """Best-effort test-result parse. Adds up every 'N passed' and 'M failed', in any order.

    jest and vitest count files and snapshots beside the tests, and cargo prints a line for each binary: where lines
    that count tests are marked (`Tests:`, `test result:`), only they count.
    """
    marked = re.findall(r"^\s*(?:Tests:?\s|test result:).*", output, re.MULTILINE)
    output = "\n".join(marked) if marked else output
    counts = {
        word: sum(int(n) for n in re.findall(rf"(\d+)\s+{word}\b", output, re.IGNORECASE))
        for word in ("passed", "failed")
    }
    return {"ts": ts, **counts} if any(counts.values()) else None


def track_active_plan(event: dict, session_dir: Path, project_root: Path) -> None:
    """Record the plan or spec file a tool call touched as the session's active plan.

    Silent on failure. `session_dir` is `.buddy/<sid>`; /buddy:focus reads and
    overrides the file this writes (active_plan.json).
    """
    try:
        from scripts.state import save_active_plan
        import time as _time
        touched = detect_plan_touch(event, project_root)
        if touched:
            save_active_plan(
                session_dir=session_dir,
                path=touched,
                source="auto",
                now=int(_time.time()),
            )
    except Exception:
        pass
