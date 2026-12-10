---
kind: entry
status: fixed
title: Buddy migration dry-run overcounts copies across profiles
closed: 2026-12-09
created: 2026-12-09
entry_kind: bug
log:
- '2026-12-09 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-09
---

## Observed

With no files in the destination and three source copies of the same path, the dry run reported three copies and zero skips, conflicts, or backups. Applying the same inputs performed one initial copy, one skip, one conflict, and one backup. A second fixture confirmed that dry-run could also overcount newly needed backups after an earlier source reserved a backup slot.

## Fixed

`6f7771b7` tracks planned destination and archive paths during a dry run. Later profiles compare against those planned files using the same rules as apply. Both regressions failed before the patch. A separate 256-case regular-file matrix matched all four preview counters to apply and verified that the preview left destination files intact. The Buddy and OpenCode adapter suites passed.
