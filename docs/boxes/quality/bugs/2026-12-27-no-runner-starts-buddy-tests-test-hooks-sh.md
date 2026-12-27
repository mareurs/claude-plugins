---
kind: entry
status: fixed
title: No runner starts buddy/tests/test_hooks_*.sh
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

Four bash suites (`post_tool_use`, `session_end`, `session_start`, `user_prompt`): pytest does not collect them, and `tests/run-all.sh`, `scripts/release.sh` and CI do not name them. All four pass by hand (2026-12-27).
**Fix:** a glob in `tests/run-all.sh`, or move their checks into pytest. Then drop the note in memory `development-commands` (project_id `buddy`).

## Closed

Fixed in 718979a9: `tests/run-all.sh` finds the four suites with a glob, so `release.sh` runs them too.
