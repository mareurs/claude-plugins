---
kind: entry
status: done
title: 'Buddy: the process on every tool call feeds five moods and the plan focus: async, or drop them?'
closed: 2026-12-27
created: 2026-12-27
entry_kind: question
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 edited:topics codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> done codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
topics:
- hooks
---

**Question for the operator.** buddy's PostToolUse hook starts Node and Python after every tool call and the agent waits for it: medians of 10 were 165, 135 and 102 ms on 2026-12-27 (load 9 to 10, 16 CPUs). It feeds five moods (stuck, victorious, test-streak, racing, exploratory), the automatic plan focus (`active_plan.json`) and, in OpenCode, the skill ledger. Four of six profiles show the moods. Options:
1. **`"async": true` on PostToolUse and PostToolUseFailure (proposed).** The hooks docs confirm it: Claude continues at once, each firing is its own process. The wait goes, the CPU cost stays. State is written without a lock and already loses 4 to 5 counts of 40 at 8 in parallel; it could lose more, and a late write can set an older plan or undo the reset of a compaction.
2. **Drop the five moods and the automatic plan focus.** The simplest and the only one that removes the cost. `/buddy:focus` stays by hand.
3. **A matcher.** Skips 31% of the calls and shifts two moods.
4. **Leave it.**
A second implementation inside the Claude Code mod was rejected: OpenCode needs the Python one.

**Measured, 2026-12-27** (haiku, throwaway projects, bars set before the run; `~/.cache/buddy-hooks-acc/live.py`, `results.jsonl`). Wait between the end of a command and its result:

| Arm | Runs | Median wait | Calls counted |
|---|---|---|---|
| no hook | 3 | 5 ms | |
| as shipped | 4 | 104 ms | all |
| `async` | 4 | 9 ms | all |

- Eight Read calls in one message, twice a run, 3 runs an arm: 48 of 48 counted in both. The loss of 4 to 5 of 40 came from a synthetic load.
- No hook error and nothing added to the context.
- In real sessions the hook took 138 ms (median of 1,091 records). About 10,000 calls a day in all sessions, in about 7,000 messages: at most 16 minutes of waiting a day, less where another hook is slower. The CPU cost stays.
- Codex 0.179.0 lists the field as `async: true` without a warning, and its docs describe it. A changed hook asks for a new review in `/hooks`, as any changed plugin script does.

**A yes to 1 starts:** the two fields in `buddy/hooks/hooks.json` and a test that pins them. **A yes to 2 starts:** the deletion with its tests and README lines.

**Confidence:** high for 1. **Not checked:** a live Codex run; a hook that ends during a compaction.

## Closed

**Answer (given for the operator, 2026-12-27: "da, în ordinea propusă"): option 1.** `async` is on PostToolUse and PostToolUseFailure (`d049e038`), pinned by a test. Checked live with buddy as shipped: 21 of 21 calls counted in 3 runs. The five moods and the plan focus stay. **Revisit when:** a mood is visibly wrong, or Codex refuses the field.
