---
kind: entry
status: fixed
title: Buddy history migration can hang when a summons log becomes a named pipe
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A summons log could become a FIFO after a regular-file check. Preview, shared-log merge and automatic cleanup still opened it for blocking text reads.

**Symptom:** Each regression child process exceeded its three-second timeout without a pipe writer.

**Reproduction:** At baseline `97f2af64aa7bebe3ddcc29665181ac7189891e45`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k summons_migration_rejects_a_fifo_inserted` with the regression test from the fixing commit on a platform supporting POSIX FIFOs.

**Root cause:** History collection, merge and cleanup used `Path.read_text` after inspecting path metadata. The descriptor verification from configuration comparison did not cover history.

**Evidence:** The targeted run timed out in all three stages before the fix. The final focused run passed the three history cases and the two earlier comparison cases.

**Fix:** Reuse nonblocking opening and verify the actual descriptor is regular before reading history or comparing configuration files. History reads retain their existing encoding and newline behavior.

**Tests added:** `buddy/tests/test_migrate_global.py:836` swaps the relevant history path to a FIFO immediately after a regular-file check in preview, merge, or cleanup. The tests confirm the conflict is reported and the legacy history survives. Buddy passed 711 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** ee0acba8c9120b7305c4280fd43cdd27d7678479 (main)
- **patch-id:** 4088f126299f32f49a291a743ed981558d9f35d4
