---
kind: entry
status: fixed
title: Buddy configuration migration can confuse Windows pathname and descriptor change times
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 open created codescout:anonymous'
- '2026-12-11 open -> fixed codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** Buddy compares the full stamps returned by pathname stat and descriptor fstat. CPython's Windows pathname and descriptor APIs can return different `st_ctime_ns` values for the same unchanged file, leading Buddy to report a spurious concurrent edit.

**Source:** [CPython #157671](https://github.com/python/cpython/issues/157671) reports the difference with Python 3.14.7 on Windows 11 / NTFS. The same-file identity comparison passed in that report.

**Evidence:** A Linux probe at `681207199ab3af6be5c625c4dedc7d01fb38da8b` changed only the source descriptor's reported `st_ctime_ns` by one nanosecond. It printed `same_file=True` and migration then raised `identity.json changed during migration copy` for the unmodified source. The platform-specific mismatch was simulated locally. Buddy was not executed on Windows for this observation.

**Root cause:** The acquisition check for configuration copies and the completion check for byte comparisons mix two metadata views in a full-stamp equality test.

**Fix:** Compare file identity, size and mtime between pathname and descriptor metadata. Compare ctime only within the same API. Check the descriptor before and after copying or archiving, and verify both descriptors again at the end of a successful duplicate comparison.

**Tests added:** Simulated Windows change times cover unchanged files, edited copies, edited archives, and an edit during duplicate comparison with restored mtime. Four focused cases failed before the fix. All 11 final focused cases passed. A temporary runtime mutation that removed ctime comparisons made all five edit-detection cases fail. Buddy passed 756 tests and OpenCode passed 216 checks on Linux. Native Windows execution remains unverified.

**Resume:** Fixed in the checkout, verified with a simulated Windows metadata difference.

## Fix provenance

- **SHA:** d6108b6a47013c9c22df001798f3f95a9fb3118f (main)
- **patch-id:** 67372c32df6ae5723d3ddc1141cf789b45a06674

## Closed

Commit `d6108b6a` separates cross-API file identity and metadata from same-API change-time checks. The simulated Windows discrepancy and real concurrent edits are covered by regression tests on Linux.
