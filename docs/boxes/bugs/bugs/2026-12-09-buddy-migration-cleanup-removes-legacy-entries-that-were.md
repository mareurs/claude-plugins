---
kind: entry
status: fixed
title: Buddy migration cleanup removes legacy entries that were never imported
closed: 2026-12-09
created: 2026-12-09
entry_kind: bug
log:
- '2026-12-09 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-09
---

## Observed

SessionStart used recursive deletion on legacy skills and memory trees after merging them. Isolated tests reproduced deletion of an untraversed directory symlink and of regular files inserted or changed after the merge completed.

## Fixed

`3ae586e4` records the pre-copy metadata of regular files processed by the merge. Cleanup matches each file against that record and prunes empty directories. Unprocessed links and files whose metadata changed remain in the legacy profile. The regression fixtures failed before the patch and now pass with the Buddy and OpenCode adapter suites.
