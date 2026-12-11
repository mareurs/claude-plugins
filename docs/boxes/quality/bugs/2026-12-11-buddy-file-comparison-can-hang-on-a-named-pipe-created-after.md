---
kind: entry
status: fixed
title: Buddy file comparison can hang on a named pipe created after layout validation
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** Both preview and apply could block when a regular configuration destination became a FIFO after migration checked the layout and before comparing contents.

**Symptom:** Each regression child process exceeded its three-second timeout. There was no writer on the pipe.

**Reproduction:** At baseline `c4b39d27d7ed0ae146567e976dc701b22054059e`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k fifo_created_after_destination_validation` with the regression test from the fixing commit on a platform supporting POSIX FIFOs.

**Root cause:** `_same_file_contents` opened path names in blocking mode and checked the descriptors only after both opens had returned.

**Evidence:** The targeted run timed out in both modes before the fix. Both cases passed in the final run and confirmed that the pipe and legacy file were preserved.

**Fix:** Open comparison inputs in nonblocking, binary mode where those flags exist. Verify the opened descriptors are regular files before reading them, with the same path-conflict error used by preflight.

**Tests added:** `buddy/tests/test_migrate_global.py:790` introduces a FIFO immediately after actual preflight in subprocesses for preview and apply. Buddy passed 708 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 6df8c64894ebec6f32ae55689d966f9903214cd3 (main)
- **patch-id:** 82d15e30c1ea00790172854144032be69007e745
