---
kind: entry
status: fixed
title: Buddy can delete a copied legacy file after the migrated copy disappears
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** Automatic migration could delete the remaining legacy configuration after the newly published destination was replaced or removed before cleanup.

**Symptom:** The four copy-and-change cases failed at `assert identity.exists()`, including both a newly created destination and a source that replaced an older destination. In the latter case the backup contained the older destination's bytes.

**Reproduction:** At baseline `af0d54d7e8bba13127a6eb076852d2d4d2e423dd`, run `cd buddy && python3 -m pytest -q tests/test_hook_helpers.py -k rechecks_destination_before_cleanup` with the expanded regression test from the fixing commit.

**Root cause:** The previous cleanup guard stored comparison metadata only for duplicates. A copied or archived source remained eligible for removal based solely on its own metadata.

**Evidence:** The targeted destination run reported four failures and five passes before the fix. The final focused run passed all 11 destination and archive cases.

**Fix:** Track the retained path for each processed configuration file, updating earlier paths when a later profile causes the retained destination to be archived. Compare the retained file with the unchanged legacy source before removal.

**Tests added:** `buddy/tests/test_hook_helpers.py:922` covers duplicates, new copies, and copies that replace an older version. The multi-profile test covers cleanup through the retained backup and retry after that backup is removed. Buddy passed 699 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 25aabd24e7c56ca5e6007d231d2802cd9d244352 (main)
- **patch-id:** c79760f5795832084ebcc16ada3bfc1ac51fa9e1
