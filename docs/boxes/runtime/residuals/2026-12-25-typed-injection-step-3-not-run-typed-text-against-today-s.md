---
kind: entry
status: open
title: 'Typed injection, step 3 not run: typed text against today''s uniform text, with a WRONG-kind arm (cost of a mistyped session)'
created: 2026-12-25
entry_kind: residual
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-25
---

Step 2 showed the channel works. Not measured: whether a text chosen by session kind beats today's uniform SessionStart text, and what a text of the wrong kind costs. Design: `channel.py` scenarios for target, examine, queue and errand; arms today / typed / wrong-typed / none; about 10 to 15 USD; needs the operator's go-ahead. Before it: the operator's blind slice of about 20 held-out rows (the kinds are agreed between models only), and the rule answers 1 to 3 of the scratch question `2026-12-25-typed-context-injection-five-rule-questions-for-the-operator`.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-typed-injection-step-3-not-run-typed-text-against-today-s

## Now

**2026-12-26: the operator's blind slice is scored; codebook v1 is kept.** Overseer entry `system/operator-labeling/2026-12-25-session-kinds-sheet-tsv-20-held-out-session-starts-mark-the` (status scored, overseer commit 912ae5b8). 10 random rows count; the operator's first marks agree with the whole-session model label on 8 (0.80, exactly the threshold), on 9 with one mark the operator corrected after seeing the definition. The model that saw only the first prompt: 8 of 10.

**Still before step 3:**
1. Boundary sentences for the pairs the marks show as badly separated: `target`/`examine`, `errand`/`operate`, `thread`/`queue`, `target`/`shape`, `examine`/`operate`, `plan`/`thread`. Not written.
2. The mined set holds 33 of 496 starts typed by an agent (memory `gotchas`; residual "Mined session set holds 33 of 496 starts typed by an agent"). Recount kinds and agreement without them.
3. "Four models agree" as a stand-in for the operator: the operator's first mark agrees on 10 of 14 such rows (differs on 2 random and 2 boundary rows; on two of the four the operator's second look moved to the models' kind). Usable on clear rows, not near a boundary.
4. The operator's go-ahead for the run (about 10-15 USD) and the answers to rule questions 1-4 of typed injection.
