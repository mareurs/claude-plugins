# Removal manifest

Read this only when the era ends. `migrating-trackers` is temporary; this file lists everything its removal deletes or changes.

## Trigger

Remove when the operator declares the era over (every flat tracker is moved, archived or moved out), or when the codescout binary drops `trackers apply`. Check first: `codescout trackers --help` and `ls docs/trackers/*.md docs/issues/*.md` in the repositories in use.

## Delete

- `codescout-companion/skills/migrating-trackers/` (the whole folder).
- `tests/scenarios/migrating-trackers.md` and `tests/lib/tracker-migration-fixture.sh`. `tests/lib/skill_call_legality.py` and `tests/lib/skill_contract_calls.py` hold no case for this skill; check with `grep -n migrating tests/lib/*.py` before you finish.
- The flat-log fallback in `readHygieneDue` (`codescout-companion/hooks/session-start.mjs`, the read of `tracker-hygiene-log.md`) and its cases in `codescout-companion/hooks/session-start.test.sh`.

## Change

The migration parts of the owning skills, each with its one-line pointer in the `SKILL.md` and the clause `or when docs/trackers/<name>.md exists` of its description:

- `codescout-companion/skills/tracker-hygiene/references/migration.md`
- `codescout-companion/skills/reconnaissance/references/migration.md`
- `buddy/skills/codescout-pika/references/migration.md`
- `buddy/skills/prompt-hamsa/references/migration.md`

The two `buddy` files need a `buddy` release (`./scripts/release.sh buddy patch`); the two companion files need a `codescout-companion` release.

`CLAUDE.md` (this repository), section "A skill that makes a box also migrates its old tracker": delete it.

## Keep

`tracker-hygiene` and `box-layout` are permanent. Do not touch them except for the lines above. After the removal no permanent text names `migrating-trackers`; confirm with `grep -rn migrating-trackers codescout-companion buddy CLAUDE.md tests`.

## Order

Delete and change the files, run `./tests/run-all.sh` and `cd buddy && pytest`, then release with `release.sh`.
