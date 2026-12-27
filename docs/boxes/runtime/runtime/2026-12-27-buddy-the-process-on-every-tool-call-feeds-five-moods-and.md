---
kind: entry
status: open
title: 'Buddy: the process on every tool call feeds five moods and the plan focus: async, or drop them?'
created: 2026-12-27
entry_kind: question
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 edited:topics codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
topics:
- hooks
---

**Question for the operator.** buddy's PostToolUse hook starts Node and Python after every tool call and the agent waits for it: medians of 10 were 165, 135 and 102 ms on 2026-12-27 (load 9 to 10, 16 CPUs). It feeds five moods (stuck, victorious, test-streak, racing, exploratory), the automatic plan focus (`active_plan.json`) and, in OpenCode, the skill ledger. Four of six profiles show the moods. Options:
1. **`"async": true` on PostToolUse and PostToolUseFailure (proposed).** The hooks docs confirm it: Claude continues at once, each firing is its own process. The wait goes, the CPU cost stays. State is written without a lock and already loses 4 to 5 counts of 40 at 8 in parallel; it would lose more, and a late write can set an older plan or undo the reset of a compaction.
2. **Drop the five moods and the automatic plan focus.** The simplest and the only one that removes the cost. `/buddy:focus` stays by hand.
3. **A matcher.** Skips 31% of the calls and shifts two moods.
4. **Leave it.**
A second implementation inside the Claude Code mod was rejected: OpenCode needs the Python one.

**A yes to 1 starts:** the change, a live check in one session, and a check that Codex accepts the field. **A yes to 2 starts:** the deletion with its tests and README lines.

**Confidence:** medium. **Not checked:** `async` in a live session.
