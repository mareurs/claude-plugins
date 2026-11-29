---
kind: entry
status: open
title: 'buddy: per-session .buddy/<session>/ dirs are never removed and pile up in every repository'
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:8c541498-0714-4837-82e3-307dbc08b5d7'
status_since: 2026-11-29
---

**What happens:** buddy writes one `.buddy/<session id>/` folder per Claude Code session in the project root, and no code removes it. `buddy/scripts/state.py` removes only `.buddy/by-ppid/<pid>` entries (the `rmtree` calls at lines 415 and 422); a grep of `buddy/scripts` and `buddy/hooks` for `rmtree`, `prune`, `retention` and `max_age` finds no sweep of the session folders. `verdicts.py` trims verdicts by TTL inside a folder, not the folder.

**Measured 2026-11-29:** `~/work/mirela/backend-kotlin/.buddy/` holds 337 session folders, 295 of them older than 30 days; MRV-poc holds 347 (session-log mining, scratchpad report mine-B-product-repos.md). MRV-poc also tracks 18 files under `.buddy/` in git although its `.gitignore` excludes the folder.

**Expected:** a dead session's folder goes away after a bounded time, by the same liveness rule `by-ppid` uses or by age.
