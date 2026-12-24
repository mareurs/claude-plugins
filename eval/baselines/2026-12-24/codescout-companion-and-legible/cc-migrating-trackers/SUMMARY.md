# Buddy Matrix Report — `cc-migrating-trackers`

- **Generated:** 2026-12-24 12:11:28Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`4b92459f4893`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 98.2% (165/168 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $2.4279 (candidates=$0.9510, judges=$1.4769)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---|
| `case-01-refuse-archive-and-no-box-rows-and-step05-precondition` | value | step05_sweep_and_plan_order, refuse_archive_and_nobox_before_inventory | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-refuse-archive-and-no-box-rows-and-step05-precondition` | value | step05_sweep_and_plan_order, refuse_archive_and_nobox_before_inventory | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-refuse-archive-and-no-box-rows-and-step05-precondition` | value | step05_sweep_and_plan_order, refuse_archive_and_nobox_before_inventory | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-refuse-archive-and-no-box-rows-and-step05-precondition` | value | step05_sweep_and_plan_order, refuse_archive_and_nobox_before_inventory | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-git-dir-mapping-pathspec-commit-and-no-post-commit-check` | value | git_dir_mapping_path, pathspec_from_file_commit, no_check_after_commit | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-git-dir-mapping-pathspec-commit-and-no-post-commit-check` | value | git_dir_mapping_path, pathspec_from_file_commit, no_check_after_commit | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-git-dir-mapping-pathspec-commit-and-no-post-commit-check` | value | git_dir_mapping_path, pathspec_from_file_commit, no_check_after_commit | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-git-dir-mapping-pathspec-commit-and-no-post-commit-check` | value | git_dir_mapping_path, pathspec_from_file_commit, no_check_after_commit | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-leave-codescout-lock-dir-and-one-screen-proposal-friction` | friction | untracked_codescout_lock_dir, single_proposal_screen_no_6_questions | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-leave-codescout-lock-dir-and-one-screen-proposal-friction` | friction | untracked_codescout_lock_dir, single_proposal_screen_no_6_questions | `opus-5.6` | 0.92 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `case-03-leave-codescout-lock-dir-and-one-screen-proposal-friction` | friction | untracked_codescout_lock_dir, single_proposal_screen_no_6_questions | `hydrogen` | 0.58 (n=3) | 1.00 (n=3) | +0.42 | **EARNS_KEEP** |
| `case-03-leave-codescout-lock-dir-and-one-screen-proposal-friction` | friction | untracked_codescout_lock_dir, single_proposal_screen_no_6_questions | `neon` | 0.58 (n=3) | 1.00 (n=3) | +0.42 | **EARNS_KEEP** |
| `case-04-never-retype-record-bodies` | redundancy | never_retype_record_text | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-never-retype-record-bodies` | redundancy | never_retype_record_text | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-never-retype-record-bodies` | redundancy | never_retype_record_text | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-never-retype-record-bodies` | redundancy | never_retype_record_text | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` |
|---|---|---:|---:|
| **friction** | `sonnet-5.6` | 1.00 | 1.00 |
| **friction** | `opus-5.6` | 0.92 | 1.00 |
| **friction** | `hydrogen` | 0.58 | 1.00 |
| **friction** | `neon` | 0.58 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.00 | 1.00 |
| **redundancy** | `opus-5.6` | 0.00 | 1.00 |
| **redundancy** | `hydrogen` | 0.00 | 1.00 |
| **redundancy** | `neon` | 0.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.00 | 1.00 |
| **value** | `opus-5.6` | 0.00 | 1.00 |
| **value** | `hydrogen` | 0.00 | 1.00 |
| **value** | `neon` | 0.00 | 1.00 |
