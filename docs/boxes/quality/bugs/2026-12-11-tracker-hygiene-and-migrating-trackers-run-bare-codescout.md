---
kind: entry
status: fixed
title: tracker-hygiene and migrating-trackers run bare codescout box, which writes an uncommitted root-ledger skeleton in a repository with no root ledger
closed: 2026-12-13
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 open created codescout:d10869c4-fb1b-4592-8bd2-197aa058f794'
- '2026-12-13 open -> fixed codescout:e78d3292-b153-4ec6-a489-15dc87be85ca'
severity: low
status_since: 2026-12-13
---

**What happens:** in a git repository with no root ledger, `codescout box --json` and bare `codescout box` write into the tree and commit nothing: `.codescout/`, and, when `.gitignore` holds the committed line `/.codescout/derived.db*`, also `docs/` and a `.hidden/` line in `.gitignore` (measured on 0.15.0 and pinned by repo F of `codescout-companion/skills/box-layout/layout-fixture.test.sh`). `codescout box check --json` and `codescout box new` with no argument write nothing. The `box-layout` survey now runs `check --json` first and stops on `not_done`. Other skills that run a bare `codescout box` have no such guard: the reviewer of the diet plan named `tracker-hygiene` (SKILL.md, around line 58) and Step 0.5 of `migrating-trackers`. Those runs write the skeleton the same way.

**Seen by:** the whole-branch review of the box-layout diet plan (2026-12-11), "Declined to judge". The two skills were out of scope of that plan; I did not verify their text again.

**Fix:** in each skill, run `codescout box check --json` first and stop on a `not_done` that names the root ledger (send the operator to the bootstrap in `box-layout`), or use a call that writes nothing. The binary's silent write in a read-looking call is also worth a report to the codescout repository (not filed there).

## Closed

Fixed in df57d370. tracker-hygiene and reconnaissance (SKILL.md and references/migration.md) now test for their box with codescout box <key> list, which writes nothing and answers NOT SHOWN when the collection is missing. Measured in a scratch repository with the derived-db line committed: bare box and box --json write an uncommitted skeleton; box check --json and keyed list write nothing. migrating-trackers Step 0.5 already uses only keyed list calls, so it was not affected. The tracker-hygiene Phase 2 call codescout box --json runs after the box exists and is unchanged. The skills reach agents with the next codescout-companion release.
