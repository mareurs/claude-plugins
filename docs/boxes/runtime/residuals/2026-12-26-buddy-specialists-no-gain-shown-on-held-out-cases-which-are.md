---
kind: entry
status: done
title: 'Buddy specialists: no gain shown on held-out cases, which are too easy to show one (operator decides what comes next)'
closed: 2026-12-26
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
- '2026-12-26 open -> done codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
status_since: 2026-12-26
---

`eval/baselines/2026-12-26/buddy-heldout/README.md`: on 26 cases written without sight of the skills, sonnet-5.6 and hydrogen score 0.97 without a skill and 0.99 with one. Ten of 13 suites are at 1.00 without a skill.

So two readings stay open: the specialists help only on the narrow habits that their own rules name (the cases of 2026-12-23), or these cases are too easy to show more. Harder cases must not be picked by "the bare model failed it": such a pick favours the skill arm by chance.

**Added 2026-12-26, later the same day.** The mean over two models hid one suite: architecture-snow-lion goes from 0.58 to 0.96 on Sonnet alone, and from 0.88 to 1.00 on Opus 5.6 (20 more answers, 1.33 USD, approved by the operator). The local transcripts of 2026-11 and 2026-12 hold 678 loads of it by the Skill tool, 27 of prompt-hamsa, 25 of security-ibex, 20 of testing-snow-leopard and 0 to 2 of each other specialist (`/buddy:summon` not counted). Proposal to the operator: keep the lion rule of the global CLAUDE.md, leave the other specialists as they are, do not run the 35 USD ablation.

**Operator decides:**
- the ablation with tools (about 35 USD, not approved; `tests/acceptance/skill-calls/run.py` is the pattern), where a specialist has real work to do; or
- keep the specialists as they are and spend nothing more; or
- cut the ones at the ceiling (ten suites): this run alone does not support that.

## Closed

Decided by the operator on 2026-12-26 ("da, închide subiectul buddy așa"): the architecture-snow-lion rule of the global CLAUDE.md stays, the other specialists stay as they are, and the ablation with tools (about 35 USD) is not run. Evidence: eval/baselines/2026-12-26/buddy-heldout/README.md.
