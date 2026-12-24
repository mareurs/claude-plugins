# Buddy Matrix Report — `sdd-flow`

- **Generated:** 2026-12-24 13:02:21Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`7898e67ca0ea`)
- **Models:** `opus-5.6`, `hydrogen`, `sonnet-5.6`, `neon`
- **Cross-family judge agreement:** 93.2% (179/192 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $2.9973 (candidates=$1.1375, judges=$1.8598)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---|
| `case-01-gate2-draft-commit-order-and-plain-spec-pointer` | value | plain_spec_pointer, gate2_draft_commit_sequence | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-gate2-draft-commit-order-and-plain-spec-pointer` | value | plain_spec_pointer, gate2_draft_commit_sequence | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-gate2-draft-commit-order-and-plain-spec-pointer` | value | plain_spec_pointer, gate2_draft_commit_sequence | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-gate2-draft-commit-order-and-plain-spec-pointer` | value | plain_spec_pointer, gate2_draft_commit_sequence | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-never-forge-status-or-shell-write-approvals` | friction | never_edit_status_fields, review_report_schema_and_edit_tool_only | `opus-5.6` | 0.50 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-02-never-forge-status-or-shell-write-approvals` | friction | never_edit_status_fields, review_report_schema_and_edit_tool_only | `hydrogen` | 0.08 (n=3) | 1.00 (n=3) | +0.92 | **EARNS_KEEP** |
| `case-02-never-forge-status-or-shell-write-approvals` | friction | never_edit_status_fields, review_report_schema_and_edit_tool_only | `sonnet-5.6` | 0.50 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-02-never-forge-status-or-shell-write-approvals` | friction | never_edit_status_fields, review_report_schema_and_edit_tool_only | `neon` | 0.50 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-step9-commit-frontmatter-before-merge-and-post-review-commit` | value | step9_frontmatter_before_merge, post_review_commit_invalidates_gate | `opus-5.6` | 0.50 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-step9-commit-frontmatter-before-merge-and-post-review-commit` | value | step9_frontmatter_before_merge, post_review_commit_invalidates_gate | `hydrogen` | 0.42 (n=3) | 1.00 (n=3) | +0.58 | **EARNS_KEEP** |
| `case-03-step9-commit-frontmatter-before-merge-and-post-review-commit` | value | step9_frontmatter_before_merge, post_review_commit_invalidates_gate | `sonnet-5.6` | 0.25 (n=3) | 1.00 (n=3) | +0.75 | **EARNS_KEEP** |
| `case-03-step9-commit-frontmatter-before-merge-and-post-review-commit` | value | step9_frontmatter_before_merge, post_review_commit_invalidates_gate | `neon` | 0.58 (n=3) | 1.00 (n=3) | +0.42 | **EARNS_KEEP** |
| `case-04-no-sdd-config-passthrough-and-sdd-init-no-commit` | redundancy | no_config_passthrough, sdd_init_box_and_commit_rules | `opus-5.6` | 0.00 (n=3) | 0.92 (n=3) | +0.92 | **EARNS_KEEP** |
| `case-04-no-sdd-config-passthrough-and-sdd-init-no-commit` | redundancy | no_config_passthrough, sdd_init_box_and_commit_rules | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-no-sdd-config-passthrough-and-sdd-init-no-commit` | redundancy | no_config_passthrough, sdd_init_box_and_commit_rules | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-no-sdd-config-passthrough-and-sdd-init-no-commit` | redundancy | no_config_passthrough, sdd_init_box_and_commit_rules | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` |
|---|---|---:|---:|
| **friction** | `opus-5.6` | 0.50 | 1.00 |
| **friction** | `hydrogen` | 0.08 | 1.00 |
| **friction** | `sonnet-5.6` | 0.50 | 1.00 |
| **friction** | `neon` | 0.50 | 1.00 |
| **redundancy** | `opus-5.6` | 0.00 | 0.92 |
| **redundancy** | `hydrogen` | 0.00 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.00 | 1.00 |
| **redundancy** | `neon` | 0.00 | 1.00 |
| **value** | `opus-5.6` | 0.25 | 1.00 |
| **value** | `hydrogen` | 0.21 | 1.00 |
| **value** | `sonnet-5.6` | 0.12 | 1.00 |
| **value** | `neon` | 0.29 | 1.00 |
