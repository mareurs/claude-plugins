---
kind: entry
status: open
title: plan.py batch not rerun after the change of the earlier-sessions line (be895fd5); only its selftest ran
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-26
---

`tests/acceptance/scratch-pointer/plan.py` measures whether a session files its plan before its first change. Its result (docstring, 2026-12-23, sonnet, 6 runs a cell, 9.69 USD: n 23 of 24, s 24 of 24, h 0 of 6) predates commit `be895fd5`, which changed the earlier-sessions line of the same start text (`scratchEarlierLine` in `codescout-companion/hooks/scratch-pointer.mjs`). After that commit only `plan.py selftest` ran.

**What is not known:** whether plan filing still holds at 24 of 24 with the new line in the payload. The runs of `kinds.py` after the change measured the look before a change, not plan filing.

**To close:** run `plan.py batch` outside the agent's process tree (the docstring gives the `systemd-run` line). The full batch cost 9.69 USD; a paid run, so state the cost and get a yes first. Pass: arm s stays at 22 of 24 or better. Below that: a bug in quality/bugs with the failing cells.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-plan-py-batch-not-rerun-after-the-change-of-the-earlier
