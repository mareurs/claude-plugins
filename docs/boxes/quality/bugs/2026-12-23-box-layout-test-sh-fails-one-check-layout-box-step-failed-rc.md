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

## Now

Confirmed on `a8449158` with Codescout 0.15.0 (`4d27bae09`). With `XDG_STATE_HOME` and `UV_CACHE_DIR` placed under a writable temporary directory, the suite reports `295 passed, 1 failed`.

The failing assertion at `codescout-companion/skills/box-layout/box-layout.test.sh:333` pipes `codescout box codescout/layout check 2>&1` into `grep -q 'no findings'` with `pipefail` set. On the fixture the pipeline statuses are `141 0`: the matcher finds the text and closes the pipe while Codescout is still writing. Replacing the quiet matcher with `grep -F 'no findings'`, which drains the output, gives `0 0`. The unpiped JSON check exits 0 with empty problems and `box_check.code: 0`.

With the sandbox's read-only default state directory, the suite also fails its twin-collection test because `codescout py` cannot create its virtual environment. The isolated state removes that extra failure.
