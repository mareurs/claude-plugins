---
kind: entry
status: fixed
title: buddy splits the state of a session that starts in a subdirectory
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-27
---

**Effect:** with `cwd` = `<repo>/sub`, the signal handlers write `<repo>/.buddy/<sid>/`, and the summon bootstrap, the skill ledger and the statusline use `<repo>/sub/.buddy/<sid>/`. The statusline then shows a mood from empty signals, and a summoned specialist is missing from the root's state.
**Reproduced:** 2026-12-27, with the real hooks in a throwaway project.
**Cause:** `buddy/scripts/summon_bootstrap.py` `bootstrap` uses `Path(cwd)`, and `event_project_dir` and `parse_stdin_session` do not resolve the root. The handlers use `buddy_paths.resolve_project_root`.
**Fix:** resolve the root with that function in all three. Then drop the section in memory `gotchas` (project_id `buddy`).

## Closed

Fixed in 443d47dd. The summon hook, the skill ledger, the statusline, `track_specialist.py`, the command snippets, the specialist scan, the consolidation plan and code-status now resolve the root with `buddy_paths.resolve_project_root`. The pointer to a spilled payload is an absolute path, because the agent may stand in the subdirectory. Test: `buddy/tests/test_session_in_a_subdirectory.py` (8 cases, red before the fix). Checked with the real hooks in a throwaway project: one `.buddy/`, at the root, and the statusline shows the summoned specialist. The fixtures got their own root marker in e863ed41 and 7ce901cc.
