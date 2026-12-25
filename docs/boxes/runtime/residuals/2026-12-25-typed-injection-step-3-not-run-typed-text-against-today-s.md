---
kind: entry
status: done
title: 'Typed injection, step 3 not run: typed text against today''s uniform text, with a WRONG-kind arm (cost of a mistyped session)'
closed: 2026-12-25
created: 2026-12-25
entry_kind: residual
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-25 open -> done codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-25
---

Step 2 showed the channel works. Not measured: whether a text chosen by session kind beats today's uniform SessionStart text, and what a text of the wrong kind costs. Design: `channel.py` scenarios for target, examine, queue and errand; arms today / typed / wrong-typed / none; about 10 to 15 USD; needs the operator's go-ahead. Before it: the operator's blind slice of about 20 held-out rows (the kinds are agreed between models only), and the rule answers 1 to 3 of the scratch question `2026-12-25-typed-context-injection-five-rule-questions-for-the-operator`.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-typed-injection-step-3-not-run-typed-text-against-today-s

## Now

**2026-12-26: the operator's blind slice is scored and the operator reads it as 9 of 10; codebook v1 is kept** (overseer entry `system/operator-labeling/2026-12-25-session-kinds-sheet-tsv-20-held-out-session-starts-mark-the`, scored). The recount without agent-typed starts and the six boundary sentences are in [[2026-12-25-session-start-kinds-codebook-v1-is-kept-six-boundary]]; the operator said not to hold step 3 for more checks of the codebook, and the sentences are the working text of v1.1.

**Still before step 3:** only the operator's go-ahead for the run (about 10-15 USD). The rule questions do not block it: the slice settled the unit (the first prompt) and the human slice; the rare kinds `plan` and `thread` stay, since the operator used both; who classifies in live use is not needed for a test whose scenarios have a known kind.

**For the design of step 3:** the reference for a kind near a boundary is the operator's rule, not the whole-session model label. A first prompt with no object gets no kind and keeps the uniform text.

## Closed

Step 3 ran on 2026-12-26 on the operator's go: `tests/acceptance/scratch-pointer/kinds.py`, 102 runs, 0 invalid, 9.78 USD (commits b8c65e2e for the rule, 9799bbbb for the result). By the rule fixed before the first run: one uniform text that holds each kind's sentence does as well as a text chosen by kind, so no classifier of the first prompt is built; an errand filter is not worth its saving (one call). What the run found instead is a gap of today's text for change tasks, filed as quality/bugs `2026-12-25-sessionstart-scratch-text-a-session-with-a-change-task-does`. Table and limits: memory `where-agents-listen`. Steps 4 and 5 of the measurement ladder (A/B on real work, the Harbor kit) were for a typed injection and are not needed for this decision.
