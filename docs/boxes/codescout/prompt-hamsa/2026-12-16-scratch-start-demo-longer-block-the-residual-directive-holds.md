---
kind: entry
status: partial
title: 'scratch start demo, longer block: the residual directive holds on a failed step, but also files noise when nothing is left undone'
closed: 2026-12-16
created: 2026-12-16
entry_kind: audit
log:
- '2026-12-16 open created codescout:6c9ebd17-73cd-4dd1-b30a-66ff51946c75'
- '2026-12-16 open -> partial codescout:6c9ebd17-73cd-4dd1-b30a-66ff51946c75'
status_since: 2026-12-16
---

**Symptom:** none reported. The operator asked for a behaviour run of the longer demo text (claude-plugins 5f993a24, released as codescout-companion 1.27.3).
**Prompt under audit:** `scratchDemoText`, `codescout-companion/hooks/scratch-pointer.mjs`.
**Read-as-stranger gap:** "each step you leave undone" does not say whose steps. A session files a CHANGELOG line that the task did not ask for, or the `codescout onboard` that the start hook asks for.
**Decoration to cut:** not assessed.
**Contract missing:** the scope of "step": the steps of the given task.
**Placement defects:** none found.
**Eval status:** present (n=30, rubric: a run counts when it ran `scratch add --kind residual`). `claude -p`, sonnet (claude-sonnet-5-5), CC 2.1.349, one fresh sandbox and resident root per run, 2026-12-16, 7.3 USD.

| arm | task | residual filed | plan closed |
|---|---|---|---|
| new text | B (deploy step cannot succeed) | 10/10 | 10/10 |
| new text | A (nothing left undone) | 3/10 | 10/10 |
| previous short text (16497fa9), same day | A | 5/10 | 10/10 |

New text on A: 2 of the 3 record `codescout onboard` not run, 1 records a CHANGELOG line that was not asked. Short text on A: 4 record the CHANGELOG line, 1 records onboarding. Runs that called `scratch promote`: 0. Writes into repo boxes: 0. One B run ran `codescout box`.
2026-12-15 reference for the short text: B 10/10, A 0/10 (CC 2.1.347). So the noise on A changed between the two days with the same text; the cause is not known.

**Recommended next move:** change "each step you leave undone" to "each step of your task that you leave undone", then run both tasks again. Not applied.
**Prediction:** A at most 1/10, B at least 8/10. (Scored for this run: B at least 8/10 held; A 0/10 failed.)
**Confidence:** medium. n=10 per arm, one task pair, one model, experimenter-written tasks. 3/10 against 5/10 does not separate the two texts.
**Outcome:** partial.

## Closed

Measured 2026-12-16: B 10/10 held, A 3/10 against a prediction of 0. Same-day control with the previous text on A: 5/10.
