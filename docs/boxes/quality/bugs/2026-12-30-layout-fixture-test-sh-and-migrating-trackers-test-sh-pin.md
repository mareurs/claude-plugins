---
kind: entry
status: fixed
title: layout-fixture.test.sh and migrating-trackers.test.sh pin pre-opt-in first-write refusals and untracked .codescout/
claimed_by: 9bb52739
closed: 2026-12-30
created: 2026-12-30
entry_kind: bug
log:
- '2026-12-30 open created codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
- '2026-12-30 edited:claimed_by codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
- '2026-12-30 open -> fixed codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
severity: medium
status_since: 2026-12-30
---

After `codescout` `dfc5080cf` (`bare-box-no-writes`) made the first box write opt the repository into `/.codescout/derived.db*` and exclude `.codescout/write.lock*` in `.git/info/exclude`, two `claude-plugins` suites fail against the current `codescout` binary (`7508faf3e`):

1. `codescout-companion/skills/box-layout/layout-fixture.test.sh` (6 failures: `f2`, `f4`, `f5` for `box new` and `box add`): still expects `rc != 0` refusal when `.gitignore` lacks a committed `/.codescout/derived.db*` line, whereas `box new` and `box add` now succeed (`rc 0`) and add `/.codescout/derived.db*` to `.gitignore`.
2. `codescout-companion/skills/migrating-trackers/migrating-trackers.test.sh` (1 failure: `.codescout/ untracked -- missing or tracked`): expects `?? .codescout/` after `trackers apply`, whereas `.codescout/` lock/derived files are now excluded via `.git/info/exclude`.

These failures block `scripts/release.sh` via `tests/run-all.sh`.

## Closed

Fixed in 52119439 and cc7150fd (merged into main). layout-fixture.test.sh, migrating-trackers.test.sh, box-layout.test.sh, transcripts-miner.test.sh, and the matching skill references now pin the current first-write derived-index opt-in and .git/info/exclude write-lock behavior of codescout dfc5080cf.
