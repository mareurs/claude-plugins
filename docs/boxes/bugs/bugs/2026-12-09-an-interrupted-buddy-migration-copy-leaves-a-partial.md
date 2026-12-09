---
kind: entry
status: fixed
title: An interrupted Buddy migration copy leaves a partial destination file
closed: 2026-12-09
created: 2026-12-09
entry_kind: bug
log:
- '2026-12-09 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-09
---

## Observed

A fault-injection test let the config copy write bytes and then raise. When the destination was absent, it left a truncated file under the final name. When an older destination existed, the same interruption replaced its contents with the partial copy.

## Fixed

`ef2dc73f` stages the copy in the target directory, uses `shutil.copy2` to preserve metadata, and replaces the final file after the copy completes. The tests verify both error cases and confirm that a successful copy through a destination symlink replaces the target while preserving the link. Buddy and OpenCode adapter suites passed.
