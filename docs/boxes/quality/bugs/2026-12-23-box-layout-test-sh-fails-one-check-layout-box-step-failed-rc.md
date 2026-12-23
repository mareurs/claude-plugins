---
kind: entry
status: fixed
title: 'box-layout.test.sh fails one check: ''layout box -- step failed (rc 5)'''
closed: 2026-12-23
created: 2026-12-23
entry_kind: bug
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-23 open -> fixed codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
severity: low
status_since: 2026-12-23
---

**Observed 2026-12-23:** `bash codescout-companion/skills/box-layout/box-layout.test.sh` answers `294 passed, 1 failed`, the failure being `FAIL: layout box -- step failed (rc 5)`. Same result on `3a91eb93` in a clean worktree. It makes `./tests/run-all.sh` list the suite as failed.

**Not checked:** the cause.

**Note:** the other suites that failed in the same run need `npm ci` in `codescout-companion` (`ws`) or an empty `session-bridge/mcp-server/target`; in a clean worktree with `npm ci` they pass. `run-all.sh` exits 1.

## Closed

Fixed in 6d1c77c0: the check drains the output instead of `grep -q`; 296 passed, 0 failed, three runs.
