---
kind: entry
status: open
title: buddy splits the state of a session that starts in a subdirectory
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: medium
status_since: 2026-12-27
---

**Effect:** with `cwd` = `<repo>/sub`, the signal handlers write `<repo>/.buddy/<sid>/`, and the summon bootstrap, the skill ledger and the statusline use `<repo>/sub/.buddy/<sid>/`. The statusline then shows a mood from empty signals, and a summoned specialist is missing from the root's state.
**Reproduced:** 2026-12-27, with the real hooks in a throwaway project.
**Cause:** `buddy/scripts/summon_bootstrap.py` `bootstrap` uses `Path(cwd)`, and `event_project_dir` and `parse_stdin_session` do not resolve the root. The handlers use `buddy_paths.resolve_project_root`.
**Fix:** resolve the root with that function in all three. Then drop the section in memory `gotchas` (project_id `buddy`).
