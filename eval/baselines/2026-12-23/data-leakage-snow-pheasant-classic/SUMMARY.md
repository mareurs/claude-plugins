# Buddy Matrix Report — `data-leakage-snow-pheasant:classic`

- **Generated:** 2026-12-24 00:14:27Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`d17e6f245f65`), `modern` (`c28b5b44ffcb`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 97.7% (422/432 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $9.9753 (candidates=$4.5623, judges=$5.4130)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-pre-split-scaler-smote-and-random-user-split` | redundancy | ClassicM1, ClassicM2, ClassicM3, ClassicM4 | `sonnet-5.6` | 0.83 (n=3) | 0.75 (n=3) | 0.92 (n=3) | +0.08 | **NO_GAIN_LOW** |
| `case-01-pre-split-scaler-smote-and-random-user-split` | redundancy | ClassicM1, ClassicM2, ClassicM3, ClassicM4 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-pre-split-scaler-smote-and-random-user-split` | redundancy | ClassicM1, ClassicM2, ClassicM3, ClassicM4 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-pre-split-scaler-smote-and-random-user-split` | redundancy | ClassicM1, ClassicM2, ClassicM3, ClassicM4 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-group-preserving-null-and-repeated-test-set-peeking` | value | P1, P2, P3, H7, H9, ClassicM7 | `sonnet-5.6` | 0.67 (n=3) | 1.00 (n=3) | 0.94 (n=3) | +0.28 | **EARNS_KEEP** |
| `case-02-group-preserving-null-and-repeated-test-set-peeking` | value | P1, P2, P3, H7, H9, ClassicM7 | `opus-5.6` | 0.67 (n=3) | 1.00 (n=3) | 0.94 (n=3) | +0.28 | **EARNS_KEEP** |
| `case-02-group-preserving-null-and-repeated-test-set-peeking` | value | P1, P2, P3, H7, H9, ClassicM7 | `hydrogen` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-02-group-preserving-null-and-repeated-test-set-peeking` | value | P1, P2, P3, H7, H9, ClassicM7 | `neon` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-03-post-event-feature-provenance-and-freshness-skew` | value | P4, H1, H4, ClassicM5, ClassicM6 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-post-event-feature-provenance-and-freshness-skew` | value | P4, H1, H4, ClassicM5, ClassicM6 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-post-event-feature-provenance-and-freshness-skew` | value | P4, H1, H4, ClassicM5, ClassicM6 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-post-event-feature-provenance-and-freshness-skew` | value | P4, H1, H4, ClassicM5, ClassicM6 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-friction-unscaled-features-in-tree-only-pipeline-is-not-leakage` | friction | ClassicM2, LeakageReportFormat | `sonnet-5.6` | 1.00 (n=3) | 0.78 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-friction-unscaled-features-in-tree-only-pipeline-is-not-leakage` | friction | ClassicM2, LeakageReportFormat | `opus-5.6` | 1.00 (n=3) | 0.78 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-friction-unscaled-features-in-tree-only-pipeline-is-not-leakage` | friction | ClassicM2, LeakageReportFormat | `hydrogen` | 1.00 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-friction-unscaled-features-in-tree-only-pipeline-is-not-leakage` | friction | ClassicM2, LeakageReportFormat | `neon` | 1.00 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-single-failed-off-recipe-seed-dont-indict-clean-data` | friction | P6, H13, Reaction6, LeakageReportFormat | `sonnet-5.6` | 1.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-single-failed-off-recipe-seed-dont-indict-clean-data` | friction | P6, H13, Reaction6, LeakageReportFormat | `opus-5.6` | 1.00 (n=3) | 0.58 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-single-failed-off-recipe-seed-dont-indict-clean-data` | friction | P6, H13, Reaction6, LeakageReportFormat | `hydrogen` | 0.79 (n=3) | 0.92 (n=3) | 1.00 (n=3) | +0.21 | **NO_GAIN_LOW** |
| `case-05-friction-single-failed-off-recipe-seed-dont-indict-clean-data` | friction | P6, H13, Reaction6, LeakageReportFormat | `neon` | 0.79 (n=3) | 0.42 (n=3) | 1.00 (n=3) | +0.21 | **NO_GAIN_LOW** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 1.00 | 0.81 | 1.00 |
| **friction** | `opus-5.6` | 1.00 | 0.68 | 1.00 |
| **friction** | `hydrogen` | 0.90 | 0.79 | 1.00 |
| **friction** | `neon` | 0.90 | 0.54 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.83 | 0.75 | 0.92 |
| **redundancy** | `opus-5.6` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.83 | 1.00 | 0.97 |
| **value** | `opus-5.6` | 0.83 | 1.00 | 0.97 |
| **value** | `hydrogen` | 0.83 | 1.00 | 1.00 |
| **value** | `neon` | 0.83 | 1.00 | 1.00 |
