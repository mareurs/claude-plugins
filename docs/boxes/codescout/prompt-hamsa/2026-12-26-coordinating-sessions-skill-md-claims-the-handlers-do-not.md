---
kind: entry
status: held
title: 'coordinating-sessions SKILL.md: claims the handlers do not make are cut or corrected'
closed: 2026-12-26
created: 2026-12-26
entry_kind: audit
log:
- '2026-12-26 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
- '2026-12-26 open -> held codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
status_since: 2026-12-26
---

**Symptom:** the 0.10.0 text said that a message starts with a line it does not start with, and that a silent hook means one cause; seven texts of the plugin disagreed with the handlers (bug closed in `e8da75ee`).
**Prompt under audit:** `session-bridge/skills/coordinating-sessions/SKILL.md` and `commands/sessions.md`, commit `434c39ef`
**Read-as-stranger gap:** a reader could look for a marker line that never comes.
**Recommended next move:** cut the false claim, keep the wake rule in one place (the `post_notice` description), and put the reply call in the message itself. Done.
**Eval status:** present: 9 cases (5 held out), 4 models, arms without / old (0.10.0) / with, n=5, 540 answers, judges agree on 99.6%. Baseline: `eval/baselines/2026-12-26/session-bridge/session-bridge-coordinating/SUMMARY.md`. Cost 15.21 USD, and 0.30 USD for the judge check.
**Prediction:** no loss against the 0.10.0 text on any case.
**Confidence:** high for the reading of the text; none for live calls (one turn, no tools).
**Outcome:** held. `with` is 1.00 in 35 of 36 cells, `old` in 36 of 36. The one loss is one criterion of case-03 on which the two judges split (sonnet-5.6, rep 3): the answer says that the call is the same, then uses `post_notice(to=)` for one session and `send_message` for the other. Both reach the target. The two texts score the same, so this run shows no harm and no gain; the reason for the change is that the claims were false. Case-07 passes on every model without the skill, now that its quoted `queued` result says not to send again.

## Closed

Baseline frozen; the losing answer was read: one split verdict, no harm.
