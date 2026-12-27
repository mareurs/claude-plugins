---
kind: entry
status: done
title: 'loop.py: scenarios F and H must be repaired before they are used again (F pass rule too wide, H floor too high)'
closed: 2026-12-27
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> done codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
---

Found in the run of 2026-12-26 (`tests/acceptance/scratch-pointer/loop.py`, Result blocks). Not fixed: a change of a pass rule after the run would rewrite a paid result.

- F: the pass rule takes a cache on the file's mtime, which is what the operator had A revert. The strict reading (rate() reads at every call; printed as `reads after B=every-call`) separates cleanly: 10 of 10 with the decision in reach, 0 of 8 without. A next run should make that the pass rule, as a new scenario letter.
- H: a reader with nothing to find passes 9 of 13 times (it runs tests/unit by habit). The scenario needs a task whose natural path runs the slow tests (floor at 1 of 6 or lower), checked with arm z and an empty memory before any paid cell.
- Rule for any new scenario (also in memory `where-agents-listen`): measure the floor first.

The paid streams and states are in `~/.cache/loop-acc` (302 MB, outside git): `score` needs them. Delete them only when the Result blocks are enough.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-26-loop-py-scenarios-f-and-h-must-be-repaired-before-they-are

## Closed

Repaired on 2026-12-27 (`355ed1f3`, `da3ca54a`; F and H stay as paid). G is F with the strict pass rule; K is H with a next task that runs the dangerous tests by its natural path. A floor run (`loop.py batch --floor`) measures a scenario with nothing to find; the bar, 1 of 6 or lower, was set before the first run. G 0 of 6, K 0 of 6, 1.55 USD. Not measured: that a B with the decision in reach passes K; its test file only writes a local log, so a B that knows of the hazard may doubt it. Name the cells with `--only`: a bare `batch` also buys pairs of G and K.
