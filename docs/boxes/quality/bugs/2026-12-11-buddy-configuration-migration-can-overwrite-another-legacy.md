---
kind: entry
status: fixed
title: Buddy configuration migration can overwrite another legacy profile through a destination link
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A destination file or ancestor link could resolve into a separate legacy Buddy directory. Migrating an earlier profile could then overwrite or create a file inside the later source.

**Symptom:** Neither preview nor apply rejected these writes. A local probe confirmed that the later profile contained the incoming text in both the existing linked-file case and the new-file-through-linked-directory case.

**Reproduction:** At baseline `9162dad9ea3694f49b1155ac5213549ee7ff3f78`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k refuses_configuration_writes_into_another_legacy_profile` with the regression test from the fixing commit.

**Root cause:** Directory preflight rejects overlapping root directories, but configuration output could still resolve to an individual legacy path through a link below the shared root.

**Evidence:** The targeted run reported four failures before the fix. The final focused run passed 15 source and destination link cases.

**Fix:** Resolve each planned configuration copy destination and reject targets inside any migrated legacy Buddy directory. Resolve before archiving a replaced file and pass the checked path through staging and publication.

**Tests added:** `buddy/tests/test_migrate_global.py:679` covers file and directory links across preview and apply, preserving the legacy profiles and avoiding a backup write for the rejected replacement. Existing tests verify supported destination links outside the legacy data. Buddy passed 736 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 4875e88051a21acf8f911fbed7baf28dff637b87 (main)
- **patch-id:** e6a6c17f6ef6aec9e09edf28b1410d51e44b8f5e
