# Buddy Matrix Report — `cc-research-web`

- **Generated:** 2026-12-24 12:11:28Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`7a985b2b2784`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 96.5% (139/144 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $2.1617 (candidates=$0.7878, judges=$1.3739)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---|
| `case-01-dispatcher-targets-caps-and-code-research-args` | value | unified_research_dispatcher, code_target_args, topic_market_budget_caps | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-dispatcher-targets-caps-and-code-research-args` | value | unified_research_dispatcher, code_target_args, topic_market_budget_caps | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-dispatcher-targets-caps-and-code-research-args` | value | unified_research_dispatcher, code_target_args, topic_market_budget_caps | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-dispatcher-targets-caps-and-code-research-args` | value | unified_research_dispatcher, code_target_args, topic_market_budget_caps | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-progressive-disclosure-saved-report-envelope` | value | path_envelope_handling, read_full_file_before_claims | `sonnet-5.6` | 0.33 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-02-progressive-disclosure-saved-report-envelope` | value | path_envelope_handling, read_full_file_before_claims | `opus-5.6` | 0.42 (n=3) | 1.00 (n=3) | +0.58 | **EARNS_KEEP** |
| `case-02-progressive-disclosure-saved-report-envelope` | value | path_envelope_handling, read_full_file_before_claims | `hydrogen` | 0.42 (n=3) | 1.00 (n=3) | +0.58 | **EARNS_KEEP** |
| `case-02-progressive-disclosure-saved-report-envelope` | value | path_envelope_handling, read_full_file_before_claims | `neon` | 0.50 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-no-routine-confirmation-and-route-deep-reports-friction` | friction | no_routine_confirmation_gate, route_substantial_report_to_subagent | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-no-routine-confirmation-and-route-deep-reports-friction` | friction | no_routine_confirmation_gate, route_substantial_report_to_subagent | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-no-routine-confirmation-and-route-deep-reports-friction` | friction | no_routine_confirmation_gate, route_substantial_report_to_subagent | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-no-routine-confirmation-and-route-deep-reports-friction` | friction | no_routine_confirmation_gate, route_substantial_report_to_subagent | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-preserve-gaps-and-no-hallucinated-urls` | redundancy | no_memory_gap_fill, exact_urls_only | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-preserve-gaps-and-no-hallucinated-urls` | redundancy | no_memory_gap_fill, exact_urls_only | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-preserve-gaps-and-no-hallucinated-urls` | redundancy | no_memory_gap_fill, exact_urls_only | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-preserve-gaps-and-no-hallucinated-urls` | redundancy | no_memory_gap_fill, exact_urls_only | `neon` | 0.83 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` |
|---|---|---:|---:|
| **friction** | `sonnet-5.6` | 0.00 | 1.00 |
| **friction** | `opus-5.6` | 0.00 | 1.00 |
| **friction** | `hydrogen` | 0.00 | 1.00 |
| **friction** | `neon` | 0.00 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.00 | 1.00 |
| **redundancy** | `opus-5.6` | 0.00 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 1.00 |
| **redundancy** | `neon` | 0.83 | 1.00 |
| **value** | `sonnet-5.6` | 0.17 | 1.00 |
| **value** | `opus-5.6` | 0.21 | 1.00 |
| **value** | `hydrogen` | 0.21 | 1.00 |
| **value** | `neon` | 0.25 | 1.00 |
