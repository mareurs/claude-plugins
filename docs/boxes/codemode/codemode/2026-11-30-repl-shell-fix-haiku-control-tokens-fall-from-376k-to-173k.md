---
kind: entry
status: open
title: 'REPL shell fix: Haiku control tokens fall from 376K to 173K (E1) and 509K to 131K (E3); the output-discipline hint does not help once the trap is gone, n=3'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: claude-plugins-b9 2026-11-30
status_since: 2026-11-30
topics:
- repl
- redirect
- measurement
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

Haiku subagents, tasks E1 (a 46 KB document: level-2 sections and the "Codex" count per section) and E3 (front-matter status and kind counts over 57 box entries, one git show each), the control arm (no hint) and the hint arm (the REPL output discipline paragraph: keep big results in a variable, return size, shape and 5 items, drill down), n=3 per cell. "Before" is the run of 2026-11-30 03:02, "after" the run of 03:18, which came after the redirect fix 28210ed5 and /reload-plugins. The two runs are not randomized against each other. An earlier attempt at the "after" run was discarded: its prompts carried the task text "undefined" (a variable of mine was rebound), so it measured nothing.

| cell | scripts before -> after | input tokens, K, before -> after |
|---|---|---|
| E1 control | 6, 9, 7 -> 3, 5, 4 | 332, 471, 325 -> 125, 221, 173 (mean 376 -> 173) |
| E1 hint | 4, 4, 11 -> 7, 4, 6 | 225, 219, 531 -> 319, 173, 319 (mean 325 -> 270) |
| E3 control | 7, 14, 8 -> 1, 4, 3 | 399, 728, 401 -> 83, 183, 128 (mean 509 -> 131) |
| E3 hint | 8, 4, 1 -> 5, 2, 1 | 427, 228, 81 -> 285, 127, 80 (mean 245 -> 164) |

- In the control arm every "after" value lies below every "before" value (E1: 221 against 325; E3: 183 against 399). The hint arm ranges overlap.
- With the buffer envelope and the pending_ack denial gone, the hint arm costs more than the control in both tasks (E1 270 against 173, E3 164 against 131). In the run before the fix it looked cheaper. The earlier gain of the hint came from agents that skipped the diagnosing scripts, not from the hint.
- Runs with a script result that carries the envelope signature (lines: 7, total: 0, NaN) fell from 8 of 12 to 0 of 12. The new note "[output cut: ...]" appeared in 8 of 12 runs, and the agents followed it to a file or a grep.
- Correctness: E3 12 of 12 after, 11 of 12 before (one run missed a file the denial dropped). E1 5 of 6 after and 5 of 6 before; the same control run (r2) names a count of 6 where the truth is 7.

Not shown: Sonnet, other tasks, a second sample of the hint wording. The hint stays unproven; the fix is the measured gain.
