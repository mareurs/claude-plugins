---
kind: entry
status: fixed
title: Buddy can strand staged archives when the migration backup directory is retargeted
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** Redirecting a symbolic link to the backup directory during an archive write could leave the staging file behind in the previous physical directory. Both primary and content-addressed archive slots were affected.

**Symptom:** Both regression cases found a `.migration-archive-*` file in the former directory after the migration stopped.

**Reproduction:** At baseline `e8c50cd51664fb8e23fab691470bbaddb2a51ed7`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k retargeted_backup_directory` with the regression test from the fixing commit.

**Root cause:** `_create_archive` staged and cleaned up using the logical parent path. After a directory link changed, that path led to the new directory.

**Evidence:** The targeted run failed in both cases before the fix. The final focused run passed 10 archive and retargeting tests.

**Fix:** Stage beside the resolved archive slot, check the logical parent still resolves to that directory before publication, and use the physical path to remove failed staging files.

**Tests added:** `buddy/tests/test_migrate_global.py:737` covers the first archive and a content-addressed archive. The test verifies both locations, preserved contents and successful retry. Buddy passed 720 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 61529c7a7eb78ccd4c897ad226fef56dfe6fd6f4 (main)
- **patch-id:** 5078b5235b61aa44995e1453878f0126e28bc4ee
