---
kind: entry
status: fixed
title: Buddy can merge or clean up legacy history when the shared log points inside a legacy profile
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A shared summons symlink could route a history merge into a migrated legacy directory. When no merge was necessary, automatic cleanup could remove a duplicate log from a second legacy profile even though the retained history was still stored in legacy data.

**Symptom:** Preview and apply accepted the linked destination. A local probe confirmed that apply inserted the imported entry into the later legacy profile and created a history lock there. The read-only automatic test reproduced removal of a legacy duplicate.

**Reproduction:** At baseline `54e8e913364249dd0fd0ba3210323c3f020af434`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py tests/test_hook_helpers.py -k 'refuses_history_writes_into_another_legacy_profile or keeps_legacy_histories_when_shared_log_points_to_one'` with the regression tests from the fixing commit.

**Root cause:** History merge resolved the shared log for locking and publication but did not check whether the resolved path lay in a migrated legacy directory. Source cleanup entries were recorded before checking where the history was retained.

**Evidence:** The targeted run reported three failures before the fix. The final focused run passed 11 history and alias cases.

**Fix:** Reject history writes into legacy directories in preview and apply. Allow access without writes when the linked log already has the merge result. In that case retain the legacy logs without creating a history lock in the old profile.

**Tests added:** Manual tests cover preview and apply against distinct history entries. The automatic test covers duplicate history under a linked destination and verifies both original logs and their directory entries. Buddy passed 745 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 2d8c29e77b75cf026a207b81699468fc38d65caf (main)
- **patch-id:** cb89d0e022d3b8f56e44e23b672906145c4fa66b
