---
kind: entry
status: fixed
title: Buddy can miss same-size edits with restored mtime after a replacement backup
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** When pathname metadata reports stable creation time as ctime, a same-size edit with restored mtime after backup could evade validation of either the source or the destination. A destination edit in this window could be overwritten without ever being archived.

**Symptom:** Both simulated Windows cases reported no error after the test edited a file immediately after backup and restored its mtime.

**Reproduction:** At baseline `7745e08c31a838fa1f5be8a2fad6729486a6cc70`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k same_size_edit_after_backup` with the regression test from the fixing commit.

**Root cause:** Descriptor change-time checks began at the copy itself. The conflict decision kept only pathname metadata across the preceding backup step.

**Evidence:** Both targeted tests failed before the fix. The final focused run passed 11 source, destination and backup cases.

**Fix:** Capture descriptor metadata for both files before archiving a replacement conflict. Verify the source snapshot when the copy descriptor opens and verify the destination snapshot again before publishing.

**Tests added:** `buddy/tests/test_migrate_global.py:738` simulates split change times, edits either file after backup with mtime restored, checks the edited and archived contents, and verifies retry. Buddy passed 758 tests and OpenCode passed 216 checks on Linux. Native Windows execution remains unverified.

**Resume:** Fixed in the checkout, with the Windows metadata behavior exercised by simulation.

## Fix provenance

- **SHA:** 89d75d5805fd77bd3c386c4a33e632e309c70364 (main)
- **patch-id:** ac2633c35113aaac35092128a72f1eee4400bf11
