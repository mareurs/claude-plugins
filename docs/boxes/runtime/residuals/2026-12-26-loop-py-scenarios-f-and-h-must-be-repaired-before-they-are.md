---
kind: entry
status: open
title: 'loop.py: scenarios F and H must be repaired before they are used again (F pass rule too wide, H floor too high)'
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-26
---

Found in the run of 2026-12-26 (`tests/acceptance/scratch-pointer/loop.py`, Result blocks). Not fixed: a change of a pass rule after the run would rewrite a paid result.

- F: the pass rule takes a cache on the file's mtime, which is what the operator had A revert. The strict reading (rate() reads at every call; printed as `reads after B=every-call`) separates cleanly: 10 of 10 with the decision in reach, 0 of 8 without. A next run should make that the pass rule, as a new scenario letter.
- H: a reader with nothing to find passes 9 of 13 times (it runs tests/unit by habit). The scenario needs a task whose natural path runs the slow tests (floor at 1 of 6 or lower), checked with arm z and an empty memory before any paid cell.
- Rule for any new scenario (also in memory `where-agents-listen`): measure the floor first.

The paid streams and states are in `~/.cache/loop-acc` (302 MB, outside git): `score` needs them. Delete them only when the Result blocks are enough.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-26-loop-py-scenarios-f-and-h-must-be-repaired-before-they-are
