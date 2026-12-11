---
kind: entry
status: open
title: Buddy configuration migration can confuse Windows pathname and descriptor change times
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 open created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** Buddy compares the full stamps returned by pathname stat and descriptor fstat. CPython's Windows pathname and descriptor APIs can return different `st_ctime_ns` values for the same unchanged file, leading Buddy to report a spurious concurrent edit.

**Source:** [CPython #157671](https://github.com/python/cpython/issues/157671) reports the difference with Python 3.14.7 on Windows 11 / NTFS. The same-file identity comparison passed in that report.

**Evidence:** A Linux probe at `681207199ab3af6be5c625c4dedc7d01fb38da8b` changed only the source descriptor's reported `st_ctime_ns` by one nanosecond. It printed `same_file=True` and migration then raised `identity.json changed during migration copy` for the unmodified source. The platform-specific mismatch was simulated locally. Buddy was not executed on Windows for this observation.

**Root cause:** The acquisition check for configuration copies and the completion check for byte comparisons mix two metadata views in a full-stamp equality test.

**Resume:** Compare path-to-path and descriptor-to-descriptor stamps and compare file identity between views. Reproduce the compatibility condition in a regression and preserve detection of same-size edits with restored mtime.
