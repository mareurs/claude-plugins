---
kind: entry
status: fixed
title: Buddy migration can delete a changed file after reusing a cached equality result
closed: 2026-12-10
created: 2026-12-10
entry_kind: bug
log:
- '2026-12-10 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-10
---

## Observed

A dry run found two identical files. The legacy file was then edited without changing its size or modification time. When the automatic migration ran in the same interpreter, the cache reused the equality result. The regression fixture showed that cleanup deleted the edited source and neither the destination nor the backup retained the edit.

## Fixed

`de3d6a68` compares fresh bytes in bounded chunks. The regression puts the change after multiple chunks, preserves the original size and modification time, and verifies that the migration archives the edited version before cleaning up its source. Buddy and OpenCode adapter suites passed.
