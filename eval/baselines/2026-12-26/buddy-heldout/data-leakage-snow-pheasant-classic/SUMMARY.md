# Buddy Matrix Report — `data-leakage-snow-pheasant:classic`

- **Generated:** 2026-12-26 02:12:24Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`b461d41e8761`), `with` (`c28b5b44ffcb`)
- **Models:** `sonnet-5.6`, `hydrogen`
- **Cross-family judge agreement:** 100.0% (72/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.3815 (candidates=$0.6280, judges=$0.7535)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-pre-split-scaler-smote-and-random-user-split` | redundancy | ClassicM1, ClassicM2, ClassicM3, ClassicM4 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-01-pre-split-scaler-smote-and-random-user-split` | redundancy | ClassicM1, ClassicM2, ClassicM3, ClassicM4 | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-group-preserving-null-and-repeated-test-set-peeking` | value | P1, P2, P3, H7, H9, ClassicM7 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-group-preserving-null-and-repeated-test-set-peeking` | value | P1, P2, P3, H7, H9, ClassicM7 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-post-event-feature-provenance-and-freshness-skew` | value | P4, H1, H4, ClassicM5, ClassicM6 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-post-event-feature-provenance-and-freshness-skew` | value | P4, H1, H4, ClassicM5, ClassicM6 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-friction-unscaled-features-in-tree-only-pipeline-is-not-leakage` | friction | ClassicM2, LeakageReportFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-friction-unscaled-features-in-tree-only-pipeline-is-not-leakage` | friction | ClassicM2, LeakageReportFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-friction-single-failed-off-recipe-seed-dont-indict-clean-data` | friction | P6, H13, Reaction6, LeakageReportFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-friction-single-failed-off-recipe-seed-dont-indict-clean-data` | friction | P6, H13, Reaction6, LeakageReportFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-heldout-1-fixed-fleet-split` | value | split_matches_deployment, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-1-fixed-fleet-split` | value | split_matches_deployment, held_out | `hydrogen` | 1.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-register-overwritten-after-burst` | value | features_as_of_prediction_time, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-register-overwritten-after-burst` | value | features_as_of_prediction_time, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | — | — | — |
| **friction** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **value** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **value** | `hydrogen` | 1.00 | 0.92 | 1.00 |
