---
kind: entry
status: fixed
title: Buddy configuration publication can write to a stale target after destination link retargeting
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A destination link could be retargeted while a migration copy was staged. With two hard-link names for the existing file, the metadata still matched even though the path changed. A retargeted directory link also stranded a staging file in the former directory.

**Symptom:** The linked-file case failed at `pytest.raises` because migration continued. The linked-directory case left a `.migration-copy-*` file at the previous physical location.

**Reproduction:** At baseline `3301e26ec26ac559226ce2886ffcdf661e6a20c6`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k retargeted_destination_links` with the regression test from the fixing commit.

**Root cause:** `_copy` checked only the final destination's file metadata. It used the logical parent for staging unless the last path component was a symbolic link.

**Evidence:** Both targeted cases failed before the fix. The final focused run passed seven cases covering retargeting, linked metadata, and destination modifications.

**Fix:** Stage beside the resolved destination, including when a parent is a symbolic link. Verify the destination still resolves to that path immediately before replacement. Remove temporary files at the original physical location on error.

**Tests added:** `buddy/tests/test_migrate_global.py:679` retargets a file and directory link between staging and publication. It checks both physical copies, staging cleanup, and retry. Buddy passed 718 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 7579fa6606825af5b6d75ed28a3dde95a369b676 (main)
- **patch-id:** 6ca560e954e95e3dd3dca76e05a355b497eb356e
