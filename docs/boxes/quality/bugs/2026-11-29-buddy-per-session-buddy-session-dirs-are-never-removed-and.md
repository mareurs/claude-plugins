---
kind: entry
status: fixed
title: 'buddy: per-session .buddy/<session>/ dirs are never removed and pile up in every repository'
closed: 2026-11-29
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:8c541498-0714-4837-82e3-307dbc08b5d7'
- '2026-11-29 open -> fixed codescout:anonymous'
status_since: 2026-11-29
---

**What happens:** buddy writes one `.buddy/<session id>/` folder per Claude Code session in the project root, and no code removes it. `buddy/scripts/state.py` removes only `.buddy/by-ppid/<pid>` entries (the `rmtree` calls at lines 415 and 422); a grep of `buddy/scripts` and `buddy/hooks` for `rmtree`, `prune`, `retention` and `max_age` finds no sweep of the session folders. `verdicts.py` trims verdicts by TTL inside a folder, not the folder.

**Measured 2026-11-29:** `~/work/edproj/edproj-backend/.buddy/` holds 337 session folders, 295 of them older than 30 days; report-poc holds 347 (session-log mining, scratchpad report mine-B-product-repos.md). report-poc also tracks 18 files under `.buddy/` in git although its `.gitignore` excludes the folder.

**Expected:** a dead session's folder goes away after a bounded time, by the same liveness rule `by-ppid` uses or by age.

## Closed

Buddy's SessionStart prunes flat UUID session directories after 30 days of inactivity in a Git working tree. It preserves the starting session, live PID mappings, recent file activity, symlinks and Git-tracked state. SessionEnd keeps state for resume. The new regression cases reproduced the missed cleanup before the fix. All 635 Buddy pytest tests and the SessionStart and SessionEnd shell suites passed on Linux. The Windows PID path was tested with a simulated WinAPI.
