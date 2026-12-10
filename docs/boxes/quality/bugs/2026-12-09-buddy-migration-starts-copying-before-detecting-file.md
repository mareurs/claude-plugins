---
kind: entry
status: fixed
title: Buddy migration starts copying before detecting file-directory conflicts
closed: 2026-12-09
created: 2026-12-09
entry_kind: bug
log:
- '2026-12-09 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-09
---

## Observed

Isolated regression fixtures used the same relative path as a file in one legacy profile and as a directory in another. Dry run could report success and apply could create destination files before failing or treating a directory as a regular-file conflict. Other fixtures reproduced partial writes when an established destination path blocked a later skill or the summons log.

## Fixed

`6154592f` gathers the legacy input paths and validates the merged output layout before copying. Dry run and apply identify the same conflicting path. Eight regression cases cover both modes, conflicts between sources, a destination file used as a parent, and destination directories occupying a skill or the summons log. The real CLI smoke check preserved all contents, and the Buddy and OpenCode adapter suites passed.
