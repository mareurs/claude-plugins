---
kind: entry
status: fixed
title: Buddy migration backup reads can hang when a source or archive becomes a named pipe
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** Backup creation, hashing and partial-archive recovery could block when a regular file became a named pipe after inspection.

**Symptom:** Each regression child process exceeded its three-second timeout without a pipe writer.

**Reproduction:** At baseline `8be4dd8dee7ac960aab2ee01ffb86eb8f5eb2050`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k migration_archive_rejects_a_fifo_inserted` with the regression test from the fixing commit on a platform supporting POSIX FIFOs.

**Root cause:** The three archive readers in `buddy/scripts/migrate_global.py` opened paths in blocking mode. Comparison and history already used a nonblocking, descriptor-checked input helper.

**Evidence:** The targeted run timed out in all three stages before the fix. The final focused run passed 12 FIFO and version-archive cases.

**Fix:** Reuse the regular-file input helper for archive copying, hashing and prefix comparison. The error preserves existing data and the ordinary archive-write cleanup removes the temporary file.

**Tests added:** `buddy/tests/test_migrate_global.py:309` exercises the three read paths in subprocesses and checks the existing bytes and the absence of leftover staging files. Buddy passed 714 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 8baf665253173cbffc826568e9b530bbac4c4676 (main)
- **patch-id:** 107087eec29b11b2e1c2373d8d9a78640136d3e3
