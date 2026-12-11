---
kind: entry
status: fixed
title: Buddy can delete a duplicate source after its destination changes before cleanup
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** Automatic migration could delete the sole remaining copy of a legacy configuration file when a previously identical destination was replaced or removed after comparison and before cleanup.

**Symptom:** Both changed-destination cases failed at `assert identity.exists()`. The original bytes had not been archived because the initial comparison found a duplicate.

**Reproduction:** At baseline `6df9aa68a1bb2fb00af814d49ef2fa8bc6560fce` with the regression test from the fixing commit, run `cd buddy && python3 -m pytest -q tests/test_hook_helpers.py -k duplicate_destination_before_cleanup`.

**Root cause:** The match in `buddy/scripts/migrate_global.py` verified both paths at comparison time. Cleanup verified the legacy file's stamp but had no record of the destination stamp used in the comparison.

**Evidence:** Replacement and removal failed before the fix, while the unchanged case passed. All three passed after the fix.

**Fix:** Carry the stamp of the destination actually read through to automatic cleanup. If a duplicate destination has changed or disappeared, retain the legacy file for reconsideration on the next run.

**Tests added:** `buddy/tests/test_hook_helpers.py:922` covers unchanged destinations, replacement, removal, and successful retry through the automatic migration entry point. Buddy passed 691 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** cf6ce6065576f18fa3c6b8424057af6f47b799e1 (main)
- **patch-id:** 615d6b815cf918cb6fdcb3c9ea0d757dc330038d
