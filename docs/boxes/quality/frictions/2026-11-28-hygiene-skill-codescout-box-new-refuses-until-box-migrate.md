---
kind: entry
status: fixed-verified
title: 'hygiene skill: codescout box new refuses until box migrate runs, so the migration cannot start, and the skill has no route for it'
closed: 2026-11-29
created: 2026-11-28
entry_kind: friction
friction_kind: missing-capability
log:
- '2026-11-28 inbox created codescout:5fa0112c-e156-4190-8c8b-ba18b8de369b'
- '2026-11-29 inbox -> fixed-verified codescout:b0648a72-9282-472c-9882-4d5372f2e1bc'
severity: med
status_since: 2026-11-29
tool: codescout box new
---

**What happened (2026-11-28):** In report-poc the skill `tracker-hygiene` could not make its box. Phase 1 and `references/migration.md` step 3 run `codescout box new <skill dir>/hygiene-box hygiene --title "Tracker hygiene sweeps"`. I ran `codescout box new` with no arguments before `box migrate`, and `codescout box` (the list that the skill reads to see whether `hygiene` exists). Both printed `NOT DONE — the verbs use the old place (.codescout/box/scripts/); run codescout box migrate (a dry run) first`, exit 1. I did not run the full `box new` command before `box migrate`: the refusal text is the same for every verb, and I stopped there.

**Why it is worse than the recon case:** For reconnaissance the box already existed, so the migration ran with `trackers apply` and no box verb (entry `2026-11-28-reconnaissance-skill-every-codescout-box-verb-refuses-with`). For hygiene the box did not exist, and `box new` is the only way the skill makes it from the template: the readme with kinds `sweep` and `meta`, the field `next_sweep_due` that the SessionStart hook reads, and the verb `check`. A mapping that makes the collection itself would have no template, no hook field and no verb. So the whole migration was blocked until `codescout box migrate --apply` ran (1 verb move, 0 files rewritten). The user had said earlier not to apply it, so I stopped and asked.

**What I did:** I stopped at the refusal and told the user the two options (apply `box migrate`, or leave the tracker). The user said to apply. After `box migrate --apply` (commit `781a732a` in report-poc), `box new` worked.

**Worth keeping:** In Phase 1 and in `migration.md` step 3, say: when `codescout box` answers `NOT DONE … box migrate`, stop and ask the user to run `codescout box migrate --apply` (read its dry run first and show it). Do not make the collection by another route, because it loses the template. Verified: the refusal text above; `box new` exit 0 after the apply; the three `by_hand` items of the dry run (`docs/trackers/ingestion-defects/II-017.md`, `II-019.md`, `II-020.md`, line 19, frontmatter) were not blocking.

## Closed

Fixed in 473f4676: references/migration.md step 3 of the hygiene skill carries the box migrate route (dry run, show, then --apply; never make the collection by another route). Phase 1 of the hygiene SKILL.md is not edited: a permanent skill must not carry migration-era text.
