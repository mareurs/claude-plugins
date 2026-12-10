---
kind: entry
status: fixed-verified
title: 'reconnaissance skill: --kind lesson is refused by a recon box made from an older template (codescout declares friction, win, residual)'
closed: 2026-12-06
created: 2026-11-29
entry_kind: friction
log:
- '2026-11-29 inbox created codescout:8c541498-0714-4837-82e3-307dbc08b5d7'
- '2026-12-06 inbox -> fixed-verified codescout:2994b226-b5de-45f4-9333-f65d525eed7e'
status_since: 2026-12-06
---

**What happened:** on 2026-11-29, `codescout box recon add --kind lesson …` in `~/work/claude/codescout` answered `NOT DONE — … box \`recon\` declares entry_kinds: friction, win, residual`. The skill `codescout-companion:reconnaissance` (§ Lessons) teaches `--kind lesson` and says Phase 1 prints open lessons with `codescout box recon lessons`. The codescout recon box (`docs/boxes/codescout/recon/`) was made before the template gained `lesson`, and a box owns its readme from its creation, so a template change does not reach it.

**Cost:** one refused call, and a lesson filed as `friction` that `recon lessons` will not print.

**Expected:** the skill names the fallback when the box lacks the kind (file as `friction` with **Worth keeping:**, or add `lesson` to the box readme with the one command that does it), or `codescout box check` reports a recon box whose kinds lag the skill.

## Closed

Fixed in ee4fc963: SKILL.md § Lessons now says: when lesson is refused, file a friction with **Worth keeping:**. test-recon-skill-split.sh passes (37/0).
