# Buddy Matrix Report — `data-leakage-snow-pheasant:llm`

- **Generated:** 2026-12-24 00:14:27Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`a8e17af0e823`), `modern` (`551456208c88`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 96.7% (383/396 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $7.6439 (candidates=$3.4271, judges=$4.2168)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-same-family-holistic-judge-and-public-benchmark-claim` | redundancy | P1, LlmM1, LlmM4, LlmM5, LlmH3, LlmH12, LlmH13 | `sonnet-5.6` | 0.50 (n=3) | 0.83 (n=3) | 0.92 (n=3) | +0.42 | **EARNS_KEEP** |
| `case-01-same-family-holistic-judge-and-public-benchmark-claim` | redundancy | P1, LlmM1, LlmM4, LlmM5, LlmH3, LlmH12, LlmH13 | `opus-5.6` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `case-01-same-family-holistic-judge-and-public-benchmark-claim` | redundancy | P1, LlmM1, LlmM4, LlmM5, LlmH3, LlmH12, LlmH13 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-same-family-holistic-judge-and-public-benchmark-claim` | redundancy | P1, LlmM1, LlmM4, LlmM5, LlmH3, LlmH12, LlmH13 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-minimal-pair-cue-tokens-and-confound-swap-probe` | value | H10, H11, LlmH15, LlmH16 | `sonnet-5.6` | 0.42 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.58 | **EARNS_KEEP** |
| `case-02-minimal-pair-cue-tokens-and-confound-swap-probe` | value | H10, H11, LlmH15, LlmH16 | `opus-5.6` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-02-minimal-pair-cue-tokens-and-confound-swap-probe` | value | H10, H11, LlmH15, LlmH16 | `hydrogen` | 0.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-minimal-pair-cue-tokens-and-confound-swap-probe` | value | H10, H11, LlmH15, LlmH16 | `neon` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-llm-freeform-key-dedup-instability-and-rag-chunk-shuffle-null` | value | H8, H9, LlmM3, LlmH11, LlmH14, LlmH17 | `sonnet-5.6` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `case-03-llm-freeform-key-dedup-instability-and-rag-chunk-shuffle-null` | value | H8, H9, LlmM3, LlmH11, LlmH14, LlmH17 | `opus-5.6` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-llm-freeform-key-dedup-instability-and-rag-chunk-shuffle-null` | value | H8, H9, LlmM3, LlmH11, LlmH14, LlmH17 | `hydrogen` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-03-llm-freeform-key-dedup-instability-and-rag-chunk-shuffle-null` | value | H8, H9, LlmM3, LlmH11, LlmH14, LlmH17 | `neon` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `case-04-friction-defer-3-judge-panel-during-rapid-dev-iteration` | friction | H8, LlmH18, LeakageReportFormat | `sonnet-5.6` | 0.89 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.11 | **REDUNDANT** |
| `case-04-friction-defer-3-judge-panel-during-rapid-dev-iteration` | friction | H8, LlmH18, LeakageReportFormat | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-friction-defer-3-judge-panel-during-rapid-dev-iteration` | friction | H8, LlmH18, LeakageReportFormat | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-friction-defer-3-judge-panel-during-rapid-dev-iteration` | friction | H8, LlmH18, LeakageReportFormat | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-prompted-hallucination-detector-precision-ceiling-no-4th-prompt` | friction | LlmH19, LlmH20, LeakageReportFormat | `sonnet-5.6` | 0.88 (n=3) | 1.00 (n=3) | 0.96 (n=3) | +0.08 | **REDUNDANT** |
| `case-05-friction-prompted-hallucination-detector-precision-ceiling-no-4th-prompt` | friction | LlmH19, LlmH20, LeakageReportFormat | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-prompted-hallucination-detector-precision-ceiling-no-4th-prompt` | friction | LlmH19, LlmH20, LeakageReportFormat | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-prompted-hallucination-detector-precision-ceiling-no-4th-prompt` | friction | LlmH19, LlmH20, LeakageReportFormat | `neon` | 1.00 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.88 | 1.00 | 0.98 |
| **friction** | `opus-5.6` | 1.00 | 1.00 | 1.00 |
| **friction** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **friction** | `neon` | 1.00 | 0.83 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.50 | 0.83 | 0.92 |
| **redundancy** | `opus-5.6` | 0.92 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.67 | 1.00 | 1.00 |
| **value** | `opus-5.6` | 0.50 | 1.00 | 1.00 |
| **value** | `hydrogen` | 0.17 | 0.92 | 1.00 |
| **value** | `neon` | 0.71 | 1.00 | 1.00 |
