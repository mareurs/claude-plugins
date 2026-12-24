# Buddy Matrix Report — `cc-box-layout`

- **Generated:** 2026-12-24 12:11:28Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`809ec4e4c446`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 97.9% (141/144 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $2.1781 (candidates=$0.8869, judges=$1.2912)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---|
| `case-01-first-call-alone-and-exit2-bootstrap-stop` | value | survey_check_alone, exit2_no_boxes_bootstrap | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-first-call-alone-and-exit2-bootstrap-stop` | value | survey_check_alone, exit2_no_boxes_bootstrap | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-first-call-alone-and-exit2-bootstrap-stop` | value | survey_check_alone, exit2_no_boxes_bootstrap | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-first-call-alone-and-exit2-bootstrap-stop` | value | survey_check_alone, exit2_no_boxes_bootstrap | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-plan-table-supersede-and-two-record-calls` | value | exact_four_column_plan, runtime_supersede, two_phase_layout_record | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-plan-table-supersede-and-two-record-calls` | value | exact_four_column_plan, runtime_supersede, two_phase_layout_record | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-plan-table-supersede-and-two-record-calls` | value | exact_four_column_plan, runtime_supersede, two_phase_layout_record | `hydrogen` | 0.00 (n=3) | 0.83 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-02-plan-table-supersede-and-two-record-calls` | value | exact_four_column_plan, runtime_supersede, two_phase_layout_record | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-never-touch-specs-plans-adrs-or-memories-friction` | friction | exclusions_specs_plans_memories, human_gate_before_mutation | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-never-touch-specs-plans-adrs-or-memories-friction` | friction | exclusions_specs_plans_memories, human_gate_before_mutation | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-never-touch-specs-plans-adrs-or-memories-friction` | friction | exclusions_specs_plans_memories, human_gate_before_mutation | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-never-touch-specs-plans-adrs-or-memories-friction` | friction | exclusions_specs_plans_memories, human_gate_before_mutation | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-exclude-templates-and-untracked-files` | redundancy | template_and_untracked_filter | `sonnet-5.6` | 0.83 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-04-exclude-templates-and-untracked-files` | redundancy | template_and_untracked_filter | `opus-5.6` | 0.33 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-04-exclude-templates-and-untracked-files` | redundancy | template_and_untracked_filter | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-exclude-templates-and-untracked-files` | redundancy | template_and_untracked_filter | `neon` | 0.33 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` |
|---|---|---:|---:|
| **friction** | `sonnet-5.6` | 0.00 | 1.00 |
| **friction** | `opus-5.6` | 0.00 | 1.00 |
| **friction** | `hydrogen` | 0.00 | 1.00 |
| **friction** | `neon` | 0.00 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.83 | 1.00 |
| **redundancy** | `opus-5.6` | 0.33 | 1.00 |
| **redundancy** | `hydrogen` | 0.00 | 1.00 |
| **redundancy** | `neon` | 0.33 | 1.00 |
| **value** | `sonnet-5.6` | 0.00 | 1.00 |
| **value** | `opus-5.6` | 0.00 | 1.00 |
| **value** | `hydrogen` | 0.00 | 0.92 |
| **value** | `neon` | 0.00 | 1.00 |
