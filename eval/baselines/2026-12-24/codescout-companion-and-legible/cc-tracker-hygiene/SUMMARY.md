# Buddy Matrix Report — `cc-tracker-hygiene`

- **Generated:** 2026-12-24 12:11:28Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`d2d1aa0e1065`), `modern` (`62f6287f839d`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 93.4% (213/228 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $3.7818 (candidates=$1.5946, judges=$2.1873)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-precondition-doctor-gate-and-librarian-move-supersedes` | value | precondition_augmentation_absent_stop, supersedes_link_direction, doc_move_no_git_mv_no_link_scan_write | `sonnet-5.6` | 0.25 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.75 | **EARNS_KEEP** |
| `case-01-precondition-doctor-gate-and-librarian-move-supersedes` | value | precondition_augmentation_absent_stop, supersedes_link_direction, doc_move_no_git_mv_no_link_scan_write | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-precondition-doctor-gate-and-librarian-move-supersedes` | value | precondition_augmentation_absent_stop, supersedes_link_direction, doc_move_no_git_mv_no_link_scan_write | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-precondition-doctor-gate-and-librarian-move-supersedes` | value | precondition_augmentation_absent_stop, supersedes_link_direction, doc_move_no_git_mv_no_link_scan_write | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-sweep-box-entry-next-sweep-due-and-trust-graduation` | value | hygiene_box_sweep_command, next_sweep_due_field, graduation_rules | `sonnet-5.6` | 0.00 (n=3) | — | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-sweep-box-entry-next-sweep-due-and-trust-graduation` | value | hygiene_box_sweep_command, next_sweep_due_field, graduation_rules | `opus-5.6` | 0.00 (n=3) | — | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-sweep-box-entry-next-sweep-due-and-trust-graduation` | value | hygiene_box_sweep_command, next_sweep_due_field, graduation_rules | `hydrogen` | 0.00 (n=3) | — | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-sweep-box-entry-next-sweep-due-and-trust-graduation` | value | hygiene_box_sweep_command, next_sweep_due_field, graduation_rules | `neon` | 0.00 (n=3) | — | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-stop-conditions-and-excluded-directories-friction` | friction | three_rejects_stop, over_25_findings_triage, never_sweep_superpowers_or_plans_or_d6_d7 | `sonnet-5.6` | 0.00 (n=3) | 0.83 (n=3) | 0.75 (n=3) | +0.75 | **EARNS_KEEP** |
| `case-03-stop-conditions-and-excluded-directories-friction` | friction | three_rejects_stop, over_25_findings_triage, never_sweep_superpowers_or_plans_or_d6_d7 | `opus-5.6` | 0.00 (n=3) | 0.83 (n=3) | 0.92 (n=3) | +0.92 | **EARNS_KEEP** |
| `case-03-stop-conditions-and-excluded-directories-friction` | friction | three_rejects_stop, over_25_findings_triage, never_sweep_superpowers_or_plans_or_d6_d7 | `hydrogen` | 0.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-stop-conditions-and-excluded-directories-friction` | friction | three_rejects_stop, over_25_findings_triage, never_sweep_superpowers_or_plans_or_d6_d7 | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-never-close-running-collection-entries-on-age-alone` | redundancy | d16_verify_before_close_never_age_alone | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-never-close-running-collection-entries-on-age-alone` | redundancy | d16_verify_before_close_never_age_alone | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-never-close-running-collection-entries-on-age-alone` | redundancy | d16_verify_before_close_never_age_alone | `hydrogen` | 0.00 (n=3) | 0.17 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-never-close-running-collection-entries-on-age-alone` | redundancy | d16_verify_before_close_never_age_alone | `neon` | 0.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.00 | 0.83 | 0.75 |
| **friction** | `opus-5.6` | 0.00 | 0.83 | 0.92 |
| **friction** | `hydrogen` | 0.00 | 0.83 | 1.00 |
| **friction** | `neon` | 0.00 | 1.00 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.00 | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 0.00 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 0.00 | 0.17 | 1.00 |
| **redundancy** | `neon` | 0.00 | 0.50 | 1.00 |
| **value** | `sonnet-5.6` | 0.12 | 1.00 | 1.00 |
| **value** | `opus-5.6` | 0.00 | 1.00 | 1.00 |
| **value** | `hydrogen` | 0.00 | 1.00 | 1.00 |
| **value** | `neon` | 0.00 | 1.00 | 1.00 |
