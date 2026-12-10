---
kind: entry
status: fixed
title: Buddy can archive a changed conflict loser using a stale winner decision
closed: 2026-12-10
created: 2026-12-10
entry_kind: bug
log:
- '2026-12-10 fixed created codescout:anonymous'
severity: low
status_since: 2026-12-10
---

**Reproduction:** At baseline `8df5c911`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k loser_changed` with the regression test from `b2aa415d`. An edit makes the legacy file newer after the migration selects it for backup. Both cases failed with `DID NOT RAISE OSError`.

**Root cause:** `buddy/scripts/migrate_global.py:270` selects which file to archive using the conflicting modification times. The archive writer previously took a fresh stamp immediately before copying, and deduplication hashed the live source with no check against the selection.

**Fix:** `b2aa415d` carries the selected file's stamp into the archive copy and verifies it after hashing on the deduplication path. The file stays eligible for a subsequent run if the archive step reports a change.

**Tests added:** `buddy/tests/test_migrate_global.py:131` exercises both archive creation and reuse with an edit immediately before reading, and checks that a retry installs the newer edit. Buddy passed 682 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.
