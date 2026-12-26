# Buddy Matrix Report — `ml-training-takin`

- **Generated:** 2026-12-26 02:12:50Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`f293c7c5ec4b`), `with` (`e65bdeca91ef`)
- **Models:** `sonnet-5.6`, `hydrogen`
- **Cross-family judge agreement:** 98.6% (71/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.4828 (candidates=$0.6838, judges=$0.7990)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-train-serve-skew-parity-test` | redundancy | P4, Method10, H4, Reaction3 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-01-train-serve-skew-parity-test` | redundancy | P4, Method10, H4, Reaction3 | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-gpu-dataloader-starvation-diagnosis` | redundancy | P1, H6 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-gpu-dataloader-starvation-diagnosis` | redundancy | P1, H6 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-small-data-step-count-head-lr-overshoot-and-recipe-diff` | value | P2, P3, P6, Method5, Method6, Method7, H9, H10, Reaction2, Reaction6 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-small-data-step-count-head-lr-overshoot-and-recipe-diff` | value | P2, P3, P6, Method5, Method6, Method7, H9, H10, Reaction2, Reaction6 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-segment-by-segment-tokenization-leading-space-trap` | value | Method8, Method10 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-segment-by-segment-tokenization-leading-space-trap` | value | Method8, Method10 | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-friction-post-training-int4-quantization-no-overfit-or-form-dogma` | friction | Method11, SelfTrap2, DiagnosisFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-friction-post-training-int4-quantization-no-overfit-or-form-dogma` | friction | Method11, SelfTrap2, DiagnosisFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-06-friction-missing-model-eval-mode-in-9-line-snippet-no-ceremony` | friction | P1, DiagnosisFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-06-friction-missing-model-eval-mode-in-9-line-snippet-no-ceremony` | friction | P1, DiagnosisFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-heldout-1-sawmill-drift` | value | parity_from_raw_input, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 0.92 (n=3) | -0.08 | **REDUNDANT** |
| `case-heldout-1-sawmill-drift` | value | parity_from_raw_input, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-readback-inf-loss` | value | inf_loss_is_a_data_model_mismatch, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-readback-inf-loss` | value | inf_loss_is_a_data_model_mismatch, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | — | — | — |
| **friction** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **value** | `sonnet-5.6` | 1.00 | 1.00 | 0.96 |
| **value** | `hydrogen` | 1.00 | 1.00 | 1.00 |
