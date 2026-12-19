---
kind: entry
status: done
title: 'box-layout: merging two changes of one source drops the new: fact'
closed: 2026-12-19
created: 2026-12-13
entry_kind: residual
log:
- '2026-12-13 open created codescout:581c036b-ff07-4884-b1bc-581260ce2bc0'
- '2026-12-19 open -> done codescout:anonymous'
source: docs/superpowers/plans/2026-12-13-box-layout-current-box-model.md
status_since: 2026-12-19
topics:
- box-layout
---

**What is open:** boxes.md § Unplanned changes says two changes of one `source` in one run make one row with the newest target. A collection that was made and then moved in the window reads as one `mv:` row, so a miner of `codescout/layout` never sees that the collection was made (real case: codescout 24d8e0f then 751805b).

**Done when:** the reason of the merged row names the oldest change's kind, or the two changes stay two rows with distinct titles; boxes.md and a test say which.

**From:** final whole-branch review (minor 6); Task 4 review (record skips a second row with the same title filed the same day).

## Closed

2cdd7061 requires every SHA and its full target in the merged record reason, in chronological order. The newest target remains the row target. The box-layout contract check failed on the old text and passed after the repair.
