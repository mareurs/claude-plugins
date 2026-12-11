---
kind: entry
status: fixed
title: Buddy retries are blocked by truncated version archives left by older migrations
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** Atomic publication in `afc45ce8` prevented new truncated archives, but existing incomplete content-addressed backups could still block migration.

**Symptom:** Preview and apply rejected a version-archive path containing the beginning of the expected source with `migration backup slot contains unexpected data`.

**Reproduction:** At baseline `00a0e50a54eb24ab07c32883990a9a7227081cf4` with the regression test from the fixing commit, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k truncated_legacy_version_archive`.

**Root cause:** The occupied version slot in `buddy/scripts/migrate_global.py` was accepted only when its checksum matched. A partial write from an older interrupted run could neither be reused nor replaced by a retry.

**Evidence:** The empty archive and nonempty prefix cases failed at preview before the fix. Unrelated contents were rejected. All three cases passed afterward.

**Fix:** Recognize a regular file whose bytes are a strict prefix of the expected source. Apply preserves the partial file in an adjacent `.migration-incomplete-*` directory before publishing the verified full archive. Preview predicts the replacement without writing. Other mismatches remain conflicts.

**Tests added:** `buddy/tests/test_migrate_global.py:260` covers the empty, matching prefix and unrelated cases, dry-run safety, preserved bytes and an idempotent retry. Buddy passed 688 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 87b43e241f1f7368d1c0bbaafa850b1bcb18b257 (main)
- **patch-id:** 83905a6b7d52172bb2055f70f05cf4e9673e6846
