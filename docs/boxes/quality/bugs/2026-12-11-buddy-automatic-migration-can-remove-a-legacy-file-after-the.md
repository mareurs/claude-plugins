---
kind: entry
status: fixed
title: Buddy automatic migration can remove a legacy file after the retained destination changes
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** Automatic migration could clean up a legacy configuration file even after the file selected to stay in the destination was removed or superseded by an older edit during backup.

**Symptom:** Both regression cases reported a migrated profile and failed at `assert identity.exists()`. The old file was still in the backup, so an ordinary retry could no longer select it from the legacy profile.

**Reproduction:** At baseline `0fe6866414a55dd9e9fb100e628fa23cd85cf92a`, run `cd buddy && python3 -m pytest -q tests/test_hook_helpers.py -k retained_destination_changes` with the test from the fixing commit.

**Root cause:** The conflict branch in `buddy/scripts/migrate_global.py` checked the destination before replacing it when the incoming file won. When the destination won, the stage that marked the conflict processed returned without checking whether the destination still matched the selection.

**Evidence:** The targeted run reported two failures before the fix and two passes after it.

**Fix:** Recheck the retained destination after archiving. On removal or metadata change, leave the original legacy file for a later run by taking the existing migration error path.

**Tests added:** `buddy/tests/test_hook_helpers.py:922` exercises replacement and removal through automatic migration, then retries and verifies that the legacy version becomes active and is cleaned up. Buddy passed 684 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** a967c7641540c0c65e016962d2ee5ae6153a9470 (main)
- **patch-id:** eaf8004b0f2f635760432ad8e566cd69b5a7edca
