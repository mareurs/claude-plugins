---
kind: entry
status: fixed
title: An interrupted Buddy backup write can block subsequent migrations
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A terminated process left an incomplete backup at the final content-addressed path. Later attempts rejected that path even though the source was intact.

**Symptom:** A retry exited 1 with `migration backup slot contains unexpected data`.

**Reproduction:** At baseline `69cde751337caaa9ddb0d65ac37fe5f572bc1238` with the regression test from the fixing commit, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k interrupted_version_archive`. The test exits the child process after it flushes a partial write in the second archive slot, then retries the real CLI entry point.

**Root cause:** `buddy/scripts/migrate_global.py:332` opened the final path before writing and relied on exception cleanup. Abrupt process termination bypassed that cleanup.

**Evidence:** The targeted run failed on the retry before the fix and passed afterward.

**Fix:** Stage beside the final path, validate the source stamp and any expected digest, then publish the complete file with an atomic rename. Automatic and manual migration apply under the same advisory lock. A hard interruption can leave a hidden staging file that is ignored on retry. Older incomplete files already at final archive paths still require separate recovery.

**Tests added:** `buddy/tests/test_migrate_global.py:207` checks that the original source, destination and first backup survive interruption, and that retry successfully publishes the second complete backup. Buddy passed 685 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout for future archive writes.

## Fix provenance

- **SHA:** afc45ce87cc61df4dc660eb9b928613b52c83b3c (main)
- **patch-id:** 152f03ff9f251f88aa44e65d43f81eef55e45275
