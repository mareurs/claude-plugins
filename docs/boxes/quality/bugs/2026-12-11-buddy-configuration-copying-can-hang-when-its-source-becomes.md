---
kind: entry
status: fixed
title: Buddy configuration copying can hang when its source becomes a named pipe at open
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** Configuration transfer could block if a checked source became a FIFO immediately before the copy opened it. This affected both a new destination and replacement of an older file.

**Symptom:** Both regression child processes exceeded their three-second timeout without a pipe writer.

**Reproduction:** At baseline `ccf806ca6e5d2c846df2e6bf84c8a4054f8cafd0`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k migration_copy_rejects_source_fifo` with the regression test from the fixing commit on a platform supporting POSIX FIFOs.

**Root cause:** The final configuration copy used `shutil.copy2`. Its source type check and blocking open were separate operations.

**Evidence:** The targeted run timed out in both cases before the fix. The final focused run passed 19 cases covering special files, staged failures, source and destination edits, and linked destination metadata.

**Fix:** Open the source in nonblocking mode and verify the actual descriptor is regular and matches the selected source. Stream into the existing temporary file, copy the metadata, and keep the existing checks before atomic replacement.

**Tests added:** `buddy/tests/test_migrate_global.py:445` swaps the source at the open boundary for both destination states and checks original contents, backups, and staging cleanup. Buddy passed 716 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** f152e3c735698c0c9c5da56f5dab914dc1f4b851 (main)
- **patch-id:** 2b4b76b9af14a975b70349fcc6da882bfc4812fa
