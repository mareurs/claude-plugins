---
kind: entry
status: fixed-verified
title: 'reconnaissance skill: every codescout box verb refuses with NOT DONE until box migrate runs, and neither the skill nor references/migration.md say what to do then'
closed: 2026-12-06
created: 2026-11-28
entry_kind: friction
friction_kind: wrong-guidance
log:
- '2026-11-28 inbox created codescout:5fa0112c-e156-4190-8c8b-ba18b8de369b'
- '2026-12-06 inbox -> fixed-verified codescout:2994b226-b5de-45f4-9333-f65d525eed7e'
severity: med
status_since: 2026-12-06
tool: codescout box
---

**What happened (2026-11-28):** In report-poc, `codescout box` prints `NOT DONE — the verbs use the old place (.codescout/box/scripts/); run codescout box migrate (a dry run) first`, with `found 2 file(s) at the old place, the first .codescout/box/scripts/agent-migration/agent-migration/sweep.py`. Every box verb refuses, not only the one that touches the old place. The user decided not to apply `box migrate` in this session.

**What the skill says:** `SKILL.md` Phase 1 says "Run `codescout box recon lessons` … A repository with no recon box prints nothing; go on." Phase 3 builds the box with `codescout box new` and files with `codescout box recon add`. `references/migration.md` Order step 3 says "If `codescout box` does not list `recon`, make it". In this repository the output is a refusal, not an empty list and not a list that names `recon`. The recon box exists (`docs/boxes/recon/recon/`, template `worklog`), but the skill cannot see it.

**What I did:** I read the box folders with `ls` and the readme, and I ran the migration with `trackers inventory | apply | check`, which do not call a box verb. `apply` and `check` worked (exit 0, `clean: true`). The two steps that still need a verb stay blocked: `codescout box recon close|promote` (for the 97 entries now open and stale) and `codescout box recon add` for the next entry.

**Why it is a friction:** The skill tells the agent to go on when the box is missing and to make it. With the refusal, an agent that follows `box new` would try to make a second `recon` box over an existing one, or would stop. `migration.md` also does not say that the migration itself needs no box verb.

**Worth keeping:** Add one line to Phase 1 and to `migration.md`: when `codescout box` answers `NOT DONE … box migrate`, list `docs/boxes/` and read the readme instead of the verb, run the migration (it needs no box verb), and tell the user that `recon add|close|promote` wait for `box migrate`. Verified: the refusal text above is the exact output; `apply` exit 0 with the refusal in force.

## Closed

Fixed in ee4fc963: SKILL.md Phase 1 and migration.md § Known snags now say: a box migrate refusal means the box exists (no box new) and the migration needs no box verb. test-recon-skill-split.sh passes (37/0).
