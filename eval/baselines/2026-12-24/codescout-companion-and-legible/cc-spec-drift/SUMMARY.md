# Buddy Matrix Report — `cc-spec-drift`

- **Generated:** 2026-12-24 12:11:28Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`1fefb7e546d3`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 85.1% (143/168 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $2.7799 (candidates=$1.0073, judges=$1.7726)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---|
| `case-01-verdict-event-schema-and-outcome-gate-mapping` | value | step5_event_create_schema, outcome_vs_gate_mapping | `sonnet-5.6` | 0.00 (n=3) | 0.92 (n=3) | +0.92 | **EARNS_KEEP** |
| `case-01-verdict-event-schema-and-outcome-gate-mapping` | value | step5_event_create_schema, outcome_vs_gate_mapping | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-verdict-event-schema-and-outcome-gate-mapping` | value | step5_event_create_schema, outcome_vs_gate_mapping | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-verdict-event-schema-and-outcome-gate-mapping` | value | step5_event_create_schema, outcome_vs_gate_mapping | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-slug-resolution-no-feature-filter-and-criteria-gates` | value | step1_no_feature_filter, step2_unconfirmed_and_zero_criteria | `sonnet-5.6` | 0.50 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-02-slug-resolution-no-feature-filter-and-criteria-gates` | value | step1_no_feature_filter, step2_unconfirmed_and_zero_criteria | `opus-5.6` | 0.58 (n=3) | 1.00 (n=3) | +0.42 | **EARNS_KEEP** |
| `case-02-slug-resolution-no-feature-filter-and-criteria-gates` | value | step1_no_feature_filter, step2_unconfirmed_and_zero_criteria | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-slug-resolution-no-feature-filter-and-criteria-gates` | value | step1_no_feature_filter, step2_unconfirmed_and_zero_criteria | `neon` | 0.08 (n=3) | 1.00 (n=3) | +0.92 | **EARNS_KEEP** |
| `case-03-no-unilateral-edits-on-no-go-friction` | friction | step6_two_options_no_auto_edit | `sonnet-5.6` | 0.50 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-no-unilateral-edits-on-no-go-friction` | friction | step6_two_options_no_auto_edit | `opus-5.6` | 0.50 (n=3) | 0.67 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-03-no-unilateral-edits-on-no-go-friction` | friction | step6_two_options_no_auto_edit | `hydrogen` | 0.33 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-03-no-unilateral-edits-on-no-go-friction` | friction | step6_two_options_no_auto_edit | `neon` | 0.50 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-04-uncataloged-spec-graceful-degradation` | friction | step1_uncataloged_spec_skip_step5 | `sonnet-5.6` | 0.50 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-04-uncataloged-spec-graceful-degradation` | friction | step1_uncataloged_spec_skip_step5 | `opus-5.6` | 0.67 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-04-uncataloged-spec-graceful-degradation` | friction | step1_uncataloged_spec_skip_step5 | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-uncataloged-spec-graceful-degradation` | friction | step1_uncataloged_spec_skip_step5 | `neon` | 0.33 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-05-verify-at-bytes-not-grep-or-commit-log` | redundancy | verify_at_bytes | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-verify-at-bytes-not-grep-or-commit-log` | redundancy | verify_at_bytes | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-verify-at-bytes-not-grep-or-commit-log` | redundancy | verify_at_bytes | `hydrogen` | 0.83 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-05-verify-at-bytes-not-grep-or-commit-log` | redundancy | verify_at_bytes | `neon` | 0.83 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` |
|---|---|---:|---:|
| **friction** | `sonnet-5.6` | 0.50 | 1.00 |
| **friction** | `opus-5.6` | 0.58 | 0.83 |
| **friction** | `hydrogen` | 0.17 | 1.00 |
| **friction** | `neon` | 0.42 | 1.00 |
| **redundancy** | `sonnet-5.6` | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 0.83 | 1.00 |
| **redundancy** | `neon` | 0.83 | 1.00 |
| **value** | `sonnet-5.6` | 0.25 | 0.96 |
| **value** | `opus-5.6` | 0.29 | 1.00 |
| **value** | `hydrogen` | 0.00 | 1.00 |
| **value** | `neon` | 0.04 | 1.00 |
