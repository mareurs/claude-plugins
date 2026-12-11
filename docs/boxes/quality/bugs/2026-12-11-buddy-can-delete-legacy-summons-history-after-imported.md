---
kind: entry
status: fixed
title: Buddy can delete legacy summons history after imported entries disappear from the shared log
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** Automatic migration could delete the remaining legacy summons log even after a shared log edit removed an imported entry or removed the entire shared log before cleanup.

**Symptom:** Both removal cases failed at `assert legacy.exists()`. Adding an event through the regular writer still permitted cleanup.

**Reproduction:** At baseline `5c0674c6d87cecc667d5a2e7903e2a55e3b37e6c`, run `cd buddy && python3 -m pytest -q tests/test_hook_helpers.py -k rechecks_imported_summons_before_cleanup` with the regression test from the fixing commit.

**Root cause:** The migration cleanup verified source metadata but did not check the retained location of merged summons history. Configuration files had separate content verification.

**Evidence:** The targeted run reported two failures and one pass before the fix. All three passed after it.

**Fix:** Under the shared history lock, verify that every nonblank legacy entry remains in the current shared log before removing the source. Keep the legacy log if any entry is missing so a later migration can restore it. Additional entries are compatible with cleanup.

**Tests added:** `buddy/tests/test_hook_helpers.py:1036` exercises a normal append, the loss of one imported entry, and removal of the shared log. The tests cover retry after missing entries. Buddy passed 702 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 5f4a450585fb49d01f02b40fa5e7d06051254d84 (main)
- **patch-id:** c3b9969c18bf1642b3ec6dec21a1d2090c5b673b
