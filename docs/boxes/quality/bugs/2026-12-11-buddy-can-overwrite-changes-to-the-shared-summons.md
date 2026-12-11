---
kind: entry
status: fixed
title: Buddy can overwrite changes to the shared summons destination while staging its merge
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A writer outside Buddy's advisory history lock could create, replace, remove or retarget the shared summons log after migration read it. Migration still published the merge computed from the old state.

**Symptom:** All four staging-window regression cases failed at `pytest.raises` because migration continued despite a changed destination.

**Reproduction:** At baseline `04d57e0ce084390a6ba10bd711a3fbc1544137f3`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k summons_merge_keeps_a_destination` with the regression test from the fixing commit.

**Root cause:** `_write_summons_log` staged the merge and called `os.replace` without carrying the metadata or resolved path used when reading the destination.

**Evidence:** The targeted run reported four failures before the fix. The final focused run passed the four destination-change cases and both existing concurrent-append cases.

**Fix:** Capture the destination metadata before reading it and recheck the resolved path and metadata immediately before publication. Retain the existing shared advisory lock for cooperating Buddy writers. Leave the legacy history available after a conflict.

**Tests added:** `buddy/tests/test_migrate_global.py:619` covers creation, replacement, removal, symbolic-link retargeting and retry. Buddy passed 706 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 77b88b28ad2cd5ae414f6e536dd7dece6a72f12c (main)
- **patch-id:** 8dedc110336a5742dddf3bda4ba9c1640d223173
