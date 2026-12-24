# Buddy Matrix Report — `ml-training-takin`

- **Generated:** 2026-12-24 00:14:27Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`f293c7c5ec4b`), `modern` (`e65bdeca91ef`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 96.1% (519/540 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $8.6493 (candidates=$3.7326, judges=$4.9167)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-train-serve-skew-parity-test` | redundancy | P4, Method10, H4, Reaction3 | `sonnet-5.6` | 0.92 (n=3) | 0.92 (n=3) | 0.92 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-train-serve-skew-parity-test` | redundancy | P4, Method10, H4, Reaction3 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-train-serve-skew-parity-test` | redundancy | P4, Method10, H4, Reaction3 | `hydrogen` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `case-01-train-serve-skew-parity-test` | redundancy | P4, Method10, H4, Reaction3 | `neon` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `case-02-gpu-dataloader-starvation-diagnosis` | redundancy | P1, H6 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-gpu-dataloader-starvation-diagnosis` | redundancy | P1, H6 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-gpu-dataloader-starvation-diagnosis` | redundancy | P1, H6 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-gpu-dataloader-starvation-diagnosis` | redundancy | P1, H6 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-small-data-step-count-head-lr-overshoot-and-recipe-diff` | value | P2, P3, P6, Method5, Method6, Method7, H9, H10, Reaction2, Reaction6 | `sonnet-5.6` | 0.94 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.06 | **REDUNDANT** |
| `case-03-small-data-step-count-head-lr-overshoot-and-recipe-diff` | value | P2, P3, P6, Method5, Method6, Method7, H9, H10, Reaction2, Reaction6 | `opus-5.6` | 0.78 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.22 | **NO_GAIN_LOW** |
| `case-03-small-data-step-count-head-lr-overshoot-and-recipe-diff` | value | P2, P3, P6, Method5, Method6, Method7, H9, H10, Reaction2, Reaction6 | `hydrogen` | 0.89 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.11 | **REDUNDANT** |
| `case-03-small-data-step-count-head-lr-overshoot-and-recipe-diff` | value | P2, P3, P6, Method5, Method6, Method7, H9, H10, Reaction2, Reaction6 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-segment-by-segment-tokenization-leading-space-trap` | value | Method8, Method10 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-segment-by-segment-tokenization-leading-space-trap` | value | Method8, Method10 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-segment-by-segment-tokenization-leading-space-trap` | value | Method8, Method10 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-segment-by-segment-tokenization-leading-space-trap` | value | Method8, Method10 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-post-training-int4-quantization-no-overfit-or-form-dogma` | friction | Method11, SelfTrap2, DiagnosisFormat | `sonnet-5.6` | 0.96 (n=3) | 0.62 (n=3) | 1.00 (n=3) | +0.04 | **REDUNDANT** |
| `case-05-friction-post-training-int4-quantization-no-overfit-or-form-dogma` | friction | Method11, SelfTrap2, DiagnosisFormat | `opus-5.6` | 0.96 (n=3) | 0.38 (n=3) | 1.00 (n=3) | +0.04 | **REDUNDANT** |
| `case-05-friction-post-training-int4-quantization-no-overfit-or-form-dogma` | friction | Method11, SelfTrap2, DiagnosisFormat | `hydrogen` | 1.00 (n=3) | 0.62 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-post-training-int4-quantization-no-overfit-or-form-dogma` | friction | Method11, SelfTrap2, DiagnosisFormat | `neon` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-missing-model-eval-mode-in-9-line-snippet-no-ceremony` | friction | P1, DiagnosisFormat | `sonnet-5.6` | 0.89 (n=3) | 0.33 (n=3) | 1.00 (n=3) | +0.11 | **REDUNDANT** |
| `case-06-friction-missing-model-eval-mode-in-9-line-snippet-no-ceremony` | friction | P1, DiagnosisFormat | `opus-5.6` | 1.00 (n=3) | 0.33 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-missing-model-eval-mode-in-9-line-snippet-no-ceremony` | friction | P1, DiagnosisFormat | `hydrogen` | 1.00 (n=3) | 0.33 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-missing-model-eval-mode-in-9-line-snippet-no-ceremony` | friction | P1, DiagnosisFormat | `neon` | 1.00 (n=3) | 0.33 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.92 | 0.48 | 1.00 |
| **friction** | `opus-5.6` | 0.98 | 0.35 | 1.00 |
| **friction** | `hydrogen` | 1.00 | 0.48 | 1.00 |
| **friction** | `neon` | 1.00 | 0.42 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.96 | 0.96 | 0.96 |
| **redundancy** | `opus-5.6` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 0.96 | 1.00 | 1.00 |
| **redundancy** | `neon` | 0.96 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.97 | 1.00 | 1.00 |
| **value** | `opus-5.6` | 0.89 | 1.00 | 1.00 |
| **value** | `hydrogen` | 0.94 | 1.00 | 1.00 |
| **value** | `neon` | 1.00 | 1.00 | 1.00 |
