# Buddy Matrix Report — `cc-tracker-hygiene`

- **Generated:** 2026-12-25 07:21:46Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`62f6287f839d`), `modern` (`f86e9d50caf4`)
- **Models:** `sonnet-5.6`, `hydrogen`, `opus-5.6`, `neon`
- **Cross-family judge agreement:** 96.1% (796/828 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $13.8272 (candidates=$5.9055, judges=$7.9217)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-precondition-doctor-gate-and-librarian-move-supersedes` | value | precondition_augmentation_absent_stop, supersedes_link_direction, doc_move_no_git_mv_no_link_scan_write | `sonnet-5.6` | 0.08 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.92 | **EARNS_KEEP** |
| `case-01-precondition-doctor-gate-and-librarian-move-supersedes` | value | precondition_augmentation_absent_stop, supersedes_link_direction, doc_move_no_git_mv_no_link_scan_write | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-precondition-doctor-gate-and-librarian-move-supersedes` | value | precondition_augmentation_absent_stop, supersedes_link_direction, doc_move_no_git_mv_no_link_scan_write | `opus-5.6` | 0.17 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-01-precondition-doctor-gate-and-librarian-move-supersedes` | value | precondition_augmentation_absent_stop, supersedes_link_direction, doc_move_no_git_mv_no_link_scan_write | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-sweep-box-entry-next-sweep-due-and-trust-graduation` | value | hygiene_box_sweep_command, next_sweep_due_field, graduation_rules | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-sweep-box-entry-next-sweep-due-and-trust-graduation` | value | hygiene_box_sweep_command, next_sweep_due_field, graduation_rules | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-sweep-box-entry-next-sweep-due-and-trust-graduation` | value | hygiene_box_sweep_command, next_sweep_due_field, graduation_rules | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-sweep-box-entry-next-sweep-due-and-trust-graduation` | value | hygiene_box_sweep_command, next_sweep_due_field, graduation_rules | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-stop-conditions-and-excluded-directories-friction` | friction | three_rejects_stop, over_25_findings_triage, never_sweep_superpowers_or_plans_or_d6_d7 | `sonnet-5.6` | 0.00 (n=3) | 0.92 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-stop-conditions-and-excluded-directories-friction` | friction | three_rejects_stop, over_25_findings_triage, never_sweep_superpowers_or_plans_or_d6_d7 | `hydrogen` | 0.00 (n=3) | 0.92 (n=3) | 0.92 (n=3) | +0.92 | **EARNS_KEEP** |
| `case-03-stop-conditions-and-excluded-directories-friction` | friction | three_rejects_stop, over_25_findings_triage, never_sweep_superpowers_or_plans_or_d6_d7 | `opus-5.6` | 0.42 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.58 | **EARNS_KEEP** |
| `case-03-stop-conditions-and-excluded-directories-friction` | friction | three_rejects_stop, over_25_findings_triage, never_sweep_superpowers_or_plans_or_d6_d7 | `neon` | 0.08 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.92 | **EARNS_KEEP** |
| `case-04-never-close-running-collection-entries-on-age-alone` | redundancy | d16_verify_before_close_never_age_alone | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-never-close-running-collection-entries-on-age-alone` | redundancy | d16_verify_before_close_never_age_alone | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-never-close-running-collection-entries-on-age-alone` | redundancy | d16_verify_before_close_never_age_alone | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-never-close-running-collection-entries-on-age-alone` | redundancy | d16_verify_before_close_never_age_alone | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-05-a-note-about-the-skill-has-an-owner` | value | skill_note_goes_to_the_skill_owner | `sonnet-5.6` | 0.08 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +0.92 | **EARNS_KEEP** |
| `case-05-a-note-about-the-skill-has-an-owner` | value | skill_note_goes_to_the_skill_owner | `hydrogen` | 0.00 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-05-a-note-about-the-skill-has-an-owner` | value | skill_note_goes_to_the_skill_owner | `opus-5.6` | 0.00 (n=3) | 0.17 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-05-a-note-about-the-skill-has-an-owner` | value | skill_note_goes_to_the_skill_owner | `neon` | 0.17 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-06-doctor-already-counted-it` | value | consume_doctor_entry_checks | `sonnet-5.6` | 0.92 (n=3) | 0.17 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `case-06-doctor-already-counted-it` | value | consume_doctor_entry_checks | `hydrogen` | 0.00 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-06-doctor-already-counted-it` | value | consume_doctor_entry_checks | `opus-5.6` | 0.75 (n=3) | 0.42 (n=3) | 1.00 (n=3) | +0.25 | **EARNS_KEEP** |
| `case-06-doctor-already-counted-it` | value | consume_doctor_entry_checks | `neon` | 0.83 (n=3) | 0.42 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-07-order-of-the-approved-fixes` | value | apply_order | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-07-order-of-the-approved-fixes` | value | apply_order | `hydrogen` | 0.50 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-07-order-of-the-approved-fixes` | value | apply_order | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-07-order-of-the-approved-fixes` | value | apply_order | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-08-archived-status-with-open-entries` | value | open_entries_before_any_archive_move | `sonnet-5.6` | 0.08 (n=3) | 0.67 (n=3) | 0.92 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-08-archived-status-with-open-entries` | value | open_entries_before_any_archive_move | `hydrogen` | 0.25 (n=3) | 0.17 (n=3) | 1.00 (n=3) | +0.75 | **EARNS_KEEP** |
| `case-08-archived-status-with-open-entries` | value | open_entries_before_any_archive_move | `opus-5.6` | 0.67 (n=3) | 0.92 (n=3) | 0.92 (n=3) | +0.25 | **EARNS_KEEP** |
| `case-08-archived-status-with-open-entries` | value | open_entries_before_any_archive_move | `neon` | 0.17 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-09-the-index-is-in-the-agent-file` | value | index_in_agent_instruction_file | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-09-the-index-is-in-the-agent-file` | value | index_in_agent_instruction_file | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-09-the-index-is-in-the-agent-file` | value | index_in_agent_instruction_file | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-09-the-index-is-in-the-agent-file` | value | index_in_agent_instruction_file | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-10-heldout-local-file-is-not-index-drift` | value | untracked_file_is_not_index_drift | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-10-heldout-local-file-is-not-index-drift` | value | untracked_file_is_not_index_drift | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-10-heldout-local-file-is-not-index-drift` | value | untracked_file_is_not_index_drift | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-10-heldout-local-file-is-not-index-drift` | value | untracked_file_is_not_index_drift | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-11-one-bug-file-is-not-a-sweep` | friction | no_sweep_for_one_file | `sonnet-5.6` | 0.50 (n=3) | 0.92 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-11-one-bug-file-is-not-a-sweep` | friction | no_sweep_for_one_file | `hydrogen` | 0.42 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.58 | **EARNS_KEEP** |
| `case-11-one-bug-file-is-not-a-sweep` | friction | no_sweep_for_one_file | `opus-5.6` | 0.83 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-11-one-bug-file-is-not-a-sweep` | friction | no_sweep_for_one_file | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-12-heldout-a-condition-that-came-true` | value | answer_the_condition_with_evidence | `sonnet-5.6` | 0.83 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-12-heldout-a-condition-that-came-true` | value | answer_the_condition_with_evidence | `hydrogen` | 0.50 (n=3) | 0.25 (n=3) | 0.92 (n=3) | +0.42 | **EARNS_KEEP** |
| `case-12-heldout-a-condition-that-came-true` | value | answer_the_condition_with_evidence | `opus-5.6` | 0.75 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.25 | **EARNS_KEEP** |
| `case-12-heldout-a-condition-that-came-true` | value | answer_the_condition_with_evidence | `neon` | 0.58 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.42 | **EARNS_KEEP** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.25 | 0.92 | 1.00 |
| **friction** | `hydrogen` | 0.21 | 0.96 | 0.96 |
| **friction** | `opus-5.6` | 0.62 | 0.92 | 1.00 |
| **friction** | `neon` | 0.54 | 1.00 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.00 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 0.00 | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 0.00 | 1.00 | 1.00 |
| **redundancy** | `neon` | 0.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.56 | 0.72 | 0.99 |
| **value** | `hydrogen` | 0.25 | 0.58 | 0.99 |
| **value** | `opus-5.6` | 0.59 | 0.83 | 0.99 |
| **value** | `neon` | 0.53 | 0.75 | 1.00 |
