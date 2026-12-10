---
kind: entry
status: fixed
title: Buddy migration accepts a file that changes while it is being copied
closed: 2026-12-10
created: 2026-12-10
entry_kind: bug
log:
- '2026-12-10 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-10
---

## Observed

Fault-injection tests edited the input during a successful staging copy and during archive creation. The migration continued in both cases. In the archive case it could replace the live file after archiving a different version from the edit the user had just made.

## Fixed

`9c23b8dd` compares the source metadata immediately before and after each transfer. A detected change aborts the operation, discards the new staged copy or backup, and preserves the original files. The regression fixtures exercise both paths. On Linux they keep the original file size and modification time to verify that the check uses more than those two fields. Buddy and OpenCode adapter suites passed.
