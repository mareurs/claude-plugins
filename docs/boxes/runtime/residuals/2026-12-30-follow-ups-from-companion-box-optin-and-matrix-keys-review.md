---
kind: entry
status: done
title: 'Follow-ups from companion-box-optin-and-matrix-keys review: tracker-hygiene gitignore diff, redundant ignore-line steps, and matrix compare/judges_sig'
closed: 2026-12-30
created: 2026-12-30
entry_kind: residual
log:
- '2026-12-30 open created codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
- '2026-12-30 open -> done codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
source: ba3de988
status_since: 2026-12-30
topics:
- box-layout
- eval
- hooks
---

Follow-ups noted during the review of `companion-box-optin-and-matrix-keys` (`ba3de988`) and `door-tail-start`:

1. `codescout-companion/skills/tracker-hygiene/references/migration.md:11-13` (pinned by `tracker-hygiene.test.sh:186`) still uses `git diff -- .gitignore`, which misses staged and untracked `.gitignore` changes; update to `git diff HEAD -- .gitignore` and stop on the binary's warning.
2. The pre-`box new` "Ignore line" step in `reconnaissance/references/migration.md`, `buddy/skills/codescout-pika/references/migration.md`, `buddy/skills/prompt-hamsa/references/migration.md`, and `.codescout/memories/conventions.md:46` can be retired together now that `box new` opts the repository in automatically.
3. `eval/scripts/matrix.py` `compare` (edited-case false alarm fixed in `383221de`): a case present on only one side still shifts overall means; restrict `compare` to shared cases only and freeze refreshed baselines.
4. `eval/scripts/matrix.py` `report` without `--suite`: persist active `(case_sha256, rubric_sha256)` beside `arms.json` so reverting a prompt (`A -> B -> A`) selects `A`, and filter `generate_report` by `judges_sig` when two judge panels ran in one `--run-dir`.
5. Once `door-tail-start-and-hot-view-status` lands in `codescout`, mirror the `door_tail_start` adjustment into `TAIL_START` / `liveExpansion` in `codescout-companion/hooks/core/pre-tool.mjs`.

## Closed

All five items fixed in de9ffd8e, b51d91b1, 5a15490b, 6178e7af, 9f100e48, and 8f6d825d (merged into main). The migration steps leave .gitignore opt-in to box new and stop on its dirty-.gitignore warning; matrix.py writes active.json, filters report to one judge panel and the active revision, and restricts compare to fully graded shared cases; and pre-tool.mjs ports codescout 69dc0f4a6/ac42b282f/324cbad8c (1.2M random commands matched Rust 100%).
