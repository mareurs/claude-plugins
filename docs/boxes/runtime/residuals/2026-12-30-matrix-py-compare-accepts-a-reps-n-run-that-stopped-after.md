---
kind: entry
status: open
title: matrix.py compare accepts a --reps N run that stopped after rep 1 without naming the incomplete rep count
created: 2026-12-30
entry_kind: residual
log:
- '2026-12-30 open created codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
source: 8f6d825d
status_since: 2026-12-30
topics:
- eval
---

In `eval/scripts/matrix.py`, a `--reps 3` run that stopped after completing rep 1 has grades for both arms, so `report` and `compare` treat the cell as complete without noting that fewer reps ran than requested.

**Next step:** Decide how many reps the comparison gate requires, record requested `reps` in `active.json`, and have `report` / `compare` name rows with fewer reps.
