---
kind: entry
status: open
title: 'Buddy specialists: no gain shown on held-out cases, which are too easy to show one (operator decides what comes next)'
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
status_since: 2026-12-26
---

`eval/baselines/2026-12-26/buddy-heldout/README.md`: on 26 cases written without sight of the skills, sonnet-5.6 and hydrogen score 0.97 without a skill and 0.99 with one. Ten of 13 suites are at 1.00 without a skill.

So two readings stay open: the specialists help only on the narrow habits that their own rules name (the cases of 2026-12-23), or these cases are too easy to show more. Harder cases must not be picked by "the bare model failed it": such a pick favours the skill arm by chance.

**Operator decides:**
- the ablation with tools (about 35 USD, not approved; `tests/acceptance/skill-calls/run.py` is the pattern), where a specialist has real work to do; or
- keep the specialists as they are and spend nothing more; or
- cut the ones at the ceiling (ten suites): this run alone does not support that.
