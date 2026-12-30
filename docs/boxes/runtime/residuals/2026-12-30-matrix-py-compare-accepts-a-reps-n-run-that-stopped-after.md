---
kind: entry
status: done
title: matrix.py compare accepts a --reps N run that stopped after rep 1 without naming the incomplete rep count
closed: 2026-12-30
created: 2026-12-30
entry_kind: residual
log:
- '2026-12-30 open created codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
- '2026-12-30 open -> done codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
source: 8f6d825d
status_since: 2026-12-30
topics:
- eval
---

In `eval/scripts/matrix.py`, a `--reps 3` run that stopped after completing rep 1 has grades for both arms, so `report` and `compare` treat the cell as complete without noting that fewer reps ran than requested.

**Next step:** Decide how many reps the comparison gate requires, record requested `reps` in `active.json`, and have `report` / `compare` name rows with fewer reps.

## Closed

Done in 3bc547ee and b59b5403 (merged into main): active.json and summary.json record requested reps per (case, model), and report and compare name each row with fewer reps than its run asked for while keeping the gate verdict unchanged.
