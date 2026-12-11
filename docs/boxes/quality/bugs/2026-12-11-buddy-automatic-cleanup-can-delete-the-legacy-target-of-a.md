---
kind: entry
status: fixed
title: Buddy automatic cleanup can delete the legacy target of a shared symbolic link
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A destination symbolic link could resolve directly to a legacy file being cleaned up. The comparison succeeded because both names read the same file, and cleanup removed its only directory entry, leaving the shared link dangling.

**Symptom:** All three symbolic-link cases lost the legacy target. Hard links continued to work because the shared directory entry held the data independently.

**Reproduction:** At baseline `912a30158de958a9f3927221c7c39ad2c156d636`, run `cd buddy && python3 -m pytest -q tests/test_hook_helpers.py -k does_not_remove_a_legacy_destination_link_target` with the regression test from the fixing commit.

**Root cause:** Configuration and summons cleanup compared file contents but did not check whether the retained path resolved to the pathname being deleted. Empty history also lacked a retained-path association.

**Evidence:** The targeted run reported three failures and three passes before the fix. The final focused run passed 12 cleanup and FIFO cases.

**Fix:** Check the resolved retained path immediately before unlinking, including for empty history. Keep a legacy file where the destination points back to it. Independently named hard links remain eligible for normal cleanup.

**Tests added:** `buddy/tests/test_hook_helpers.py:850` compares symbolic and hard links for configuration, nonempty history, and empty history. A separate local probe confirmed that an unreferenced blank history can still be cleaned without creating a shared log or lock. Buddy passed 732 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 549b1c54268eaec14651b392833210ee469d7423 (main)
- **patch-id:** 6f1d3625fa9fb7b05de7fda8aaf04b66b4693bbf
