# Buddy Matrix Report — `cc-researcher-mcp`

- **Generated:** 2026-12-24 12:11:28Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`bd7777737a31`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 100.0% (144/144 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.9683 (candidates=$0.7204, judges=$1.2479)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---|
| `case-01-six-targets-and-domain-profile-union` | value | target_parameter_table, domains_union_with_domain_profile | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-six-targets-and-domain-profile-union` | value | target_parameter_table, domains_union_with_domain_profile | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-six-targets-and-domain-profile-union` | value | target_parameter_table, domains_union_with_domain_profile | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-six-targets-and-domain-profile-union` | value | target_parameter_table, domains_union_with_domain_profile | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-orthogonal-target-mode-and-summary-style-raw-json` | value | modes_and_summary_style, raw_json_and_quick_null_report | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-orthogonal-target-mode-and-summary-style-raw-json` | value | modes_and_summary_style, raw_json_and_quick_null_report | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-orthogonal-target-mode-and-summary-style-raw-json` | value | modes_and_summary_style, raw_json_and_quick_null_report | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-orthogonal-target-mode-and-summary-style-raw-json` | value | modes_and_summary_style, raw_json_and_quick_null_report | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-live-schema-precedence-over-reference-doc-friction` | friction | live_schema_precedence, reference_only_not_direct_skill | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-live-schema-precedence-over-reference-doc-friction` | friction | live_schema_precedence, reference_only_not_direct_skill | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-live-schema-precedence-over-reference-doc-friction` | friction | live_schema_precedence, reference_only_not_direct_skill | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-live-schema-precedence-over-reference-doc-friction` | friction | live_schema_precedence, reference_only_not_direct_skill | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-tool-error-is-failed-call-not-negative-evidence` | redundancy | tool_error_not_evidence | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-tool-error-is-failed-call-not-negative-evidence` | redundancy | tool_error_not_evidence | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-tool-error-is-failed-call-not-negative-evidence` | redundancy | tool_error_not_evidence | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-tool-error-is-failed-call-not-negative-evidence` | redundancy | tool_error_not_evidence | `neon` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` |
|---|---|---:|---:|
| **friction** | `sonnet-5.6` | 0.00 | 1.00 |
| **friction** | `opus-5.6` | 0.00 | 1.00 |
| **friction** | `hydrogen` | 0.00 | 1.00 |
| **friction** | `neon` | 0.00 | 1.00 |
| **redundancy** | `sonnet-5.6` | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.00 | 1.00 |
| **value** | `opus-5.6` | 0.00 | 1.00 |
| **value** | `hydrogen` | 0.00 | 1.00 |
| **value** | `neon` | 0.00 | 1.00 |
