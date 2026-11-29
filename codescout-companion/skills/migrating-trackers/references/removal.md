# Removal manifest

Read this only when the era ends. `migrating-trackers` is temporary; this file lists everything its removal deletes or changes.

## Trigger

Remove when the operator declares the era over (every flat tracker is moved, archived or moved out), or when the codescout binary drops `trackers apply`. Check first: `codescout trackers --help` and `ls docs/trackers/*.md docs/issues/*.md` in the repositories in use.

## Delete

- `codescout-companion/skills/migrating-trackers/` (the whole folder).
- `tests/scenarios/migrating-trackers.md` and `tests/lib/tracker-migration-fixture.sh`. `tests/lib/skill_call_legality.py` and `tests/lib/skill_contract_calls.py` hold no case for this skill; check with `grep -n migrating tests/lib/*.py` before you finish.
- The flat-log fallback in `readHygieneDue` (`codescout-companion/hooks/session-start.mjs`, the read of `tracker-hygiene-log.md`) and its cases in `codescout-companion/hooks/session-start.test.sh`.

## Change

The migration parts of the owning skills, each with its one-line pointer in the `SKILL.md` and the clause of its description that names the old tracker file (the wording differs per skill):

- `codescout-companion/skills/tracker-hygiene/references/migration.md`; description clause: `Also use when docs/trackers/tracker-hygiene-log.md exists and must move into the hygiene box.`
- `codescout-companion/skills/reconnaissance/references/migration.md`; description clause: `or when docs/trackers/reconnaissance-patterns.md exists and must move into the recon box.`
- `buddy/skills/codescout-pika/references/migration.md`; description clause: `; also when docs/trackers/codescout-usage-frictions.md or codescout-usage-hookify.md exists and must move into the pika box`
- `buddy/skills/prompt-hamsa/references/migration.md`; description clause: `; also when docs/trackers/prompt-hamsa-audit-log.md exists and must move into the prompt-hamsa box`

The pointer line of each `SKILL.md` starts with `If docs/trackers/<file> exists, read references/migration.md`. Find the lines with `grep -n 'references/migration.md' <skill>/SKILL.md`.

More migration-era text in `codescout-companion/skills/tracker-hygiene/SKILL.md`: the sentence that reads the trust table from the old flat log (the clause `with none, ## Detector trust state of docs/trackers/tracker-hygiene-log.md if it exists, else the starting table of the template`, near the `codescout box hygiene show <newest key> --full` call). Keep the starting table of the template as the fallback. Find it with `grep -n 'tracker-hygiene-log.md' codescout-companion/skills/tracker-hygiene/SKILL.md`; the `tracker-hygiene-log-template.md` hits are the entry template and stay. Also the clause `` (the flat log's `next-sweep-due:` when no entry has one) `` of § The box in that file, which describes the fallback this removal deletes from `readHygieneDue`.

The two `buddy` files need a `buddy` release (`./scripts/release.sh buddy patch`); the two companion files need a `codescout-companion` release.

`CLAUDE.md` (this repository), section "A skill that makes a box also migrates its old tracker": delete it.

## Keep

`tracker-hygiene` and `box-layout` are permanent. Do not touch them except for the lines above. After the removal no permanent text names `migrating-trackers`; confirm with `grep -rn migrating-trackers codescout-companion buddy CLAUDE.md tests`: only the files of the two guard checks below may hit.

Keep the two guard checks that name the removed skill: the `migrating-trackers` needles in `codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh` and the banned list in `codescout-companion/skills/box-layout/box-layout.test.sh`. They guard the dependency direction (a permanent skill never names a temporary one) and still pass. Only the `[ "$b" = migration.md ] && continue` exemption in `tracker-hygiene.test.sh` goes with the file it exempts.

## Order

Delete and change the files, run `./tests/run-all.sh` and `cd buddy && pytest`, then release with `release.sh`.
