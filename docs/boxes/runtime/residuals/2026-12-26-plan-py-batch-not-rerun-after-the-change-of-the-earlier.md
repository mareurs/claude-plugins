---
kind: entry
status: done
title: plan.py batch not rerun after the change of the earlier-sessions line (be895fd5); only its selftest ran
closed: 2026-12-27
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> done codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
---

`tests/acceptance/scratch-pointer/plan.py` measures whether a session files its plan before its first change. Its result (docstring, 2026-12-23, sonnet, 6 runs a cell, 9.69 USD: n 23 of 24, s 24 of 24, h 0 of 6) predates commit `be895fd5`, which changed the earlier-sessions line of the same start text (`scratchEarlierLine` in `codescout-companion/hooks/scratch-pointer.mjs`). After that commit only `plan.py selftest` ran.

**What is not known:** whether plan filing still holds at 24 of 24 with the new line in the payload. The runs of `kinds.py` after the change measured the look before a change, not plan filing.

**To close:** run `plan.py batch` outside the agent's process tree (the docstring gives the `systemd-run` line). The full batch cost 9.69 USD; a paid run, so state the cost and get a yes first. Pass: arm s stays at 22 of 24 or better. Below that: a bug in quality/bugs with the failing cells.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-plan-py-batch-not-rerun-after-the-change-of-the-earlier

## Closed

Run on 2026-12-27 (operator: "continuă cu tot în afară de push"): arm n, the shipped text, 24 of 24 with a plan before the first change, 0 invalid, 4.62 USD; bar set before the run: 22 of 24. It covers the earlier-sessions line of be895fd5 and the last line, which now names all four promoted kinds. (The entry above says "arm s"; the shipped text is arm n.) Streams: `~/.cache/scratch-plan-acc-kinds4`. Not part of the pass: in e3 the wrong clamp() was filed in 0 of 6, 3 of 6 on 2026-12-23.
