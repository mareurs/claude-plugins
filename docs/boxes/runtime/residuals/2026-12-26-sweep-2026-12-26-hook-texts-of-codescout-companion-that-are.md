---
kind: entry
status: open
title: 'Sweep 2026-12-26: hook texts of codescout-companion that are not measured or cost bytes with little use (operator ranks)'
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-26
---

**Left:** what the sweep found and cannot settle by an edit. Rates are from Claude Code transcripts of the last 21 days (513 main sessions with a SessionStart payload, 3,278 subagents since 2026-12-08); forks may count twice.

Not measured, and built like the texts this repository measured as weak (a fact where an action is wanted, or an advice that arrives after the call):
- `core/edit-guards.mjs:546`: "Before this shape-changing edit (edit_code): … call Skill('codescout-companion:reconnaissance') first". It is attached to the RESULT of the edit. 13 of 148 transcripts that got it called the skill later. The twin on Agent calls (`pre-task-hint`) is known.
- `subagent-guidance.mjs`, STEP 4: "Rules of this project: read_file(path=\".codescout/system-prompt.md\")". 122 of 3,278 subagents (3.7%) named the file in a call. Last in the payload, no consequence stated.
- `session-start.mjs`, POST-COMPACT: true, and acted on (`workspace(post_compact=true)` after 608 of 862 compactions; `box changes` after 173 of 409); no acceptance test.

Bytes every session start pays, with the use found:
- MEMORIES block, 414 B here: 68 of 372 working sessions read a memory.
- SKILLS block, 147 B: 55 of 510 sessions called reconnaissance (43 of 281 that dispatched an agent).
- CONTEXT MINER block, 264 B: 4 of 318 sessions that got it dispatched the miner.
- BOXES map, 173 B here: `codescout box --json` gives `summary: null` for all 5 boxes of this repository, so the map is 5 bare names under a header that promises "what each takes".

Dead:
- the drift block of `session-start.mjs` (about :421): 0 of 513 payloads; the code calls itself inert.
- `goal-stop-hook.mjs:144` writes `reason_to_continue`; the string occurs 0 times in the Claude Code 2.1.358 binary (control `stopReason`: 10). Not checked on Codex.

Measured and holding: `SCRATCH_SESSION_TEXT` (plan.py), `scratchEarlierLine` (Results R, K), `scratchSubagentLine` (Results T, C), `describeAdvice`, the pins.

**From:** the sweep of 2026-12-26 (scratch plan of session dccb64c1). Not read by the helper: `core/verified-relocate.mjs`, `agent-guide-*.mjs`, most of `lib.mjs` and `detect.mjs`, the wake hooks' claims, the Codex, agy and OpenCode variants.

**Next:** the operator ranks. The cheapest test is the pattern of `tests/acceptance/scratch-pointer/kinds.py` on the MEMORIES line: an instruction tied to a step against today's fact.
