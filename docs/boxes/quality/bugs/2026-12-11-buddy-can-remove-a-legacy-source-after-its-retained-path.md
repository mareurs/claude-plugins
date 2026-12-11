---
kind: entry
status: fixed
title: Buddy can remove a legacy source after its retained path redirects into another old profile
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A retained destination could redirect from shared storage into a second migrated legacy profile after migration and before cleanup. Cleanup could delete the original source even though the only remaining retained location was still in legacy data.

**Symptom:** In all three cases, reading the earlier source after automatic cleanup raised `FileNotFoundError`. The redirected target held equal content at a different legacy pathname.

**Reproduction:** At baseline `bd565b5ce079d115d5a0a2f5f784050473d7a34b`, run `cd buddy && python3 -m pytest -q tests/test_hook_helpers.py -k rechecks_if_retained_data_is_still_outside_legacy_profiles` with the regression test from the fixing commit.

**Root cause:** The final source-removal guard compared the retained pathname only against the source pathname. History cleanup could also lock a destination that resolved into another legacy directory after the migration plan had checked it.

**Evidence:** The targeted run reported three failures before the fix. The final focused run passed 19 cleanup and alias cases.

**Fix:** Carry the physical legacy roots through migration to cleanup. Verify the retained target is outside those roots before unlinking, and prevent history cleanup from creating a lock inside a redirected legacy path.

**Tests added:** `buddy/tests/test_hook_helpers.py:912` retargets the destination between migration and cleanup for configuration, nonempty history, and empty history. It verifies both original files and their directory entries. Buddy passed 748 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 1b1e4a604500f1960976d355a68a74a5d5fe4458 (main)
- **patch-id:** f0e6fb1e45cc2229ac9f9b88048aa3df9aaf6338
