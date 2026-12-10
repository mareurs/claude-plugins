---
kind: entry
status: fixed
title: Buddy migration can keep an older file when timestamps differ by nanoseconds
closed: 2026-12-10
created: 2026-12-10
entry_kind: bug
log:
- '2026-12-10 fixed created codescout:anonymous'
severity: low
status_since: 2026-12-10
---

**Reproduction:** Set the legacy file's modification time one nanosecond after that of the existing destination and migrate. The parent of `8d926047` kept the destination and archived the newer file. The focused run before the fix reported one failed case (one nanosecond apart) and one passed case (equal timestamps).

**Root cause:** The conflict branch in `buddy/scripts/migrate_global.py:271` compared floating-point seconds, which rounded both times in the reproduction to the same value.

**Fix:** `8d926047` compares integer nanosecond timestamps and retains the existing destination on an exact tie.

**Tests added:** `buddy/tests/test_migrate_global.py:71` checks both the selected file and the archived file for equal timestamps and a one-nanosecond difference. The Buddy suite passed 680 tests. The OpenCode adapter suite passed 216 checks.

**Resume:** Fixed in the checkout.
