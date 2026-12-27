---
kind: entry
status: open
title: 'CLAUDE.md is sorted by read trigger: rules and a pointer table stay, facts and measurements live in memory topics'
anchors:
- CLAUDE.md#Where things live sha256:feaa563f9e6ffd468fbe0841bbd45773d6beda42efe59754456e97044a63f1dc
created: 2026-11-24
entry_kind: decision
log:
- '2026-11-24 open created codescout:9b880af2-23db-4b95-9e16-ebb0c6f8d466'
- '2026-11-24 open confirmed codescout:9b880af2-23db-4b95-9e16-ebb0c6f8d466'
- '2026-11-25 open confirmed codescout:f28fefc6-99c0-4659-8dd2-25250cd05f33'
- '2026-11-27 open confirmed codescout:8be1f019-5144-4ade-800f-60c84abd9d46'
- '2026-12-12 open confirmed codescout:6a1812b9-9030-4cc7-b643-d3635ab5af6c'
- '2026-12-25 open confirmed codescout:f89fb351-d513-4860-a36f-08913d1233cd'
- '2026-12-26 open confirmed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open confirmed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
status_since: 2026-12-27
topics:
- claude-md
---

**What:** `CLAUDE.md` keeps what a session needs before it opens anything else. Machine facts and measurements live in the runtime ledger, procedures and incident detail in memory topics; the `Where things live` table names where.

**Why it matters:** one owner per fact; `CLAUDE.md` went from 36 KB to 16 KB (2026-11-24).

**Next step:** none. Spec: `docs/superpowers/specs/2026-11-24-claude-md-restructure-design.md`.

## Reaffirmed

2026-11-24: Added one row for the runtime ledger to the table; the rule is unchanged.

2026-11-24: The table now points to ledger entries for the machine facts; the rule is unchanged.

2026-11-24: Table row for open leftovers now names runtime-residuals; the read-trigger rule is unchanged.

2026-11-25: 2026-11-25: checked against the section as committed in 979ad85 (the stored hash matches it). The only change since is one new pointer row to the memory topic where-agents-listen, which exists. The rule is unchanged.

2026-11-27: 2026-11-27: checked against 981ff9d. The table row for machine facts now points to `.env` and `CLAUDE.local.md`, and the two ledger rows are gone; the read-trigger rule is unchanged. The body sentence that machine facts live in the runtime ledger is now partly true: the `machine-linux` ledger entries are still open and local configuration holds the release profiles.

2026-12-12: 2026-12-12: checked against HEAD 223b2f2e. Since 981ff9d the section gained one pointer row, to the memory topic plugin-versioning-updates, which exists; every topic the table names exists in .codescout/memories, and the address runtime-residuals still resolves. The read-trigger rule is unchanged.

2026-12-25: 2026-12-25: checked the section "Where things live" against the version of 1ebc1b28. Two rows were added or reworded (`plugin-versioning-updates`, `plugin-load-channels`) and each names an existing memory topic. The rule is unchanged.

2026-12-26: The row of § Where things live for `where-agents-listen` was reworded on 2026-12-26 (commit 68f1e4c4); the table still holds pointers only.

2026-12-27: 2026-12-27: the file was cut from 17.8 KB to 7.6 KB under this rule. The table "Where things live" now says before which step to read which topic; it still holds pointers only.
