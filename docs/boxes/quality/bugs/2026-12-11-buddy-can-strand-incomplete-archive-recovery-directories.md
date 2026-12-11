---
kind: entry
status: fixed
title: Buddy can strand incomplete-archive recovery directories after a backup link changes
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: low
status_since: 2026-12-11
---

**Summary:** A backup directory link could be redirected after recovery reserved a directory for a truncated archive. The recovery operation then used the new logical path for cleanup and stranded the reserved directory at the original location.

**Symptom:** Both regression cases found an unexpected empty `.migration-incomplete-*` directory in the previous physical backup tree.

**Reproduction:** At baseline `88a7f0f8be9fa800e0b2ebd038ae3a4335913a7c`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k retargeted_backup_directory_during_recovery` with the regression test from the fixing commit.

**Root cause:** `_archive_conflict` created and removed the recovery directory through the logical backup path. The file stamp alone could also match a hard-linked prefix in a different directory.

**Evidence:** Both targeted cases failed before the fix. The final focused run passed eight backup retargeting and version-archive cases.

**Fix:** Reserve the recovery directory beside the resolved archive. Verify both the parent path and the truncated file's metadata before moving it. Clean up the empty reservation through its physical path on error.

**Tests added:** `buddy/tests/test_migrate_global.py:799` tests retargeting to a directory with or without a hard link to the partial file. It checks both directories, preserved bytes and retry. Buddy passed 722 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 5f8914098faf50e4f0100df8f7cf476e8be97c1b (main)
- **patch-id:** d1975464b923ec5492be16dc64bd11007cd2f409
