---
kind: entry
status: fixed
title: Buddy can publish stale configuration bytes after a source edit during metadata staging
closed: 2026-12-14
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 open created codescout:anonymous'
- '2026-12-14 open -> fixed codescout:b6cb7046-0bad-49f7-a04c-d2be95c0e6cb'
severity: medium
status_since: 2026-12-14
---

**Summary:** A same-size edit with restored mtime after configuration bytes are copied can evade the final source check when Windows-style pathname metadata reports stable creation time as ctime.

**Reproduction:** At `48109255db080b3825bdcbf3548740542d1c20e5`, run migration against a newer legacy identity file and an older existing destination. Use the existing test helper for split pathname and descriptor change times. Wrap `shutil.copystat`; after it copies the metadata for a `.migration-copy-*` file, edit the original legacy source in place to the same size and restore its mtime.

**Evidence:** The local probe printed `staging_edit_injected=True replaced=1`. The source contained the modified label and the destination contained the earlier incoming label. The metadata behavior was simulated on Linux.

**Root cause:** The source descriptor is closed at the end of byte staging. After copying metadata, the copy checks the source only through pathname metadata. With a stable pathname ctime and restored mtime, that check accepts a later edit.

**Resume:** Add a regression for the edit immediately after metadata staging and recheck the selected descriptor stamp before publication. Keep the existing source-path and destination checks.

## Closed

Fixed in b4eaf7e1 and 5113337b: _copy rechecks the descriptor stamp of the source after copystat, in the divergent branch and in the absent-destination branch. Regression tests: test_migration_detects_same_size_source_edit_after_metadata_staging (+ _without_destination). buddy suite: 760 passed. An Opus review found the absent-destination branch and a test-file head defect in the first commit; both fixed in 5113337b.
