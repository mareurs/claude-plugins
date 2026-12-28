---
kind: entry
status: fixed-verified
title: SubagentStart STEP 0 sends every subagent to list the parent's scratch box, here 10 open entries that are the parent's own friction notes
closed: 2026-12-28
created: 2026-12-26
entry_kind: friction
log:
- '2026-12-26 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-28 inbox -> fixed-verified codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: med
status_since: 2026-12-28
---

Dogfood 2026-12-25. A probe subagent quoted the first line of its SubagentStart block: "STEP 0 — Before anything else, run `codescout box scratch list`: the parent session's scratch box has 10 open entries". The 10 entries are frictions and residuals the parent filed during a review; none concerns the subagent's task (a web search, a context probe, an ADR proposal). Each of six helpers was told to spend its first call on them, ahead of STEP 1 (load the tools). Expected: STEP 0 counts only entries a subagent can act on (kind plan, ruling, question), or names the parent's open plan in one line instead of asking for a list call.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-subagentstart-step-0-sends-every-subagent-to-list-the-parent

## Closed

Fixed on 2026-12-28: the line comes only when the box of the parent holds an open `todo`, `question` or `ruling` (`scratchOpenCount` with `forSubagent`). Expect fewer lines, not none: in 7 days 65 of 440 list answers held none of the three kinds, so about 15% of the calls go. A parent that keeps a question open still sends every subagent there.
