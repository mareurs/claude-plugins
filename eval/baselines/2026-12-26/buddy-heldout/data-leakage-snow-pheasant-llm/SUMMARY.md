# Buddy Matrix Report — `data-leakage-snow-pheasant:llm`

- **Generated:** 2026-12-26 02:13:23Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`7947593082ea`), `with` (`551456208c88`)
- **Models:** `sonnet-5.6`, `hydrogen`
- **Cross-family judge agreement:** 98.6% (71/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.5073 (candidates=$0.7465, judges=$0.7608)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-same-family-holistic-judge-and-public-benchmark-claim` | redundancy | P1, LlmM1, LlmM4, LlmM5, LlmH3, LlmH12, LlmH13 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-01-same-family-holistic-judge-and-public-benchmark-claim` | redundancy | P1, LlmM1, LlmM4, LlmM5, LlmH3, LlmH12, LlmH13 | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-minimal-pair-cue-tokens-and-confound-swap-probe` | value | H10, H11, LlmH15, LlmH16 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-minimal-pair-cue-tokens-and-confound-swap-probe` | value | H10, H11, LlmH15, LlmH16 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-llm-freeform-key-dedup-instability-and-rag-chunk-shuffle-null` | value | H8, H9, LlmM3, LlmH11, LlmH14, LlmH17 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-llm-freeform-key-dedup-instability-and-rag-chunk-shuffle-null` | value | H8, H9, LlmM3, LlmH11, LlmH14, LlmH17 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-friction-defer-3-judge-panel-during-rapid-dev-iteration` | friction | H8, LlmH18, LeakageReportFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-friction-defer-3-judge-panel-during-rapid-dev-iteration` | friction | H8, LlmH18, LeakageReportFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-friction-prompted-hallucination-detector-precision-ceiling-no-4th-prompt` | friction | LlmH19, LlmH20, LeakageReportFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-friction-prompted-hallucination-detector-precision-ceiling-no-4th-prompt` | friction | LlmH19, LlmH20, LeakageReportFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-heldout-1-turbine-note-groups` | value | split_group_key_must_follow_the_source, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-1-turbine-note-groups` | value | split_group_key_must_follow_the_source, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-tariff-label-review` | value | label_fixes_must_not_depend_on_one_models_errors, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-tariff-label-review` | value | label_fixes_must_not_depend_on_one_models_errors, held_out | `hydrogen` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | — | — | — |
| **friction** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **value** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **value** | `hydrogen` | 0.96 | 1.00 | 1.00 |
