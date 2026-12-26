# Buddy Matrix Report — `testing-snow-leopard`

- **Generated:** 2026-12-26 02:12:51Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`52f1e92fe693`), `with` (`45c192a71101`)
- **Models:** `hydrogen`, `sonnet-5.6`
- **Cross-family judge agreement:** 100.0% (72/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.4332 (candidates=$0.6006, judges=$0.8326)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-boundary-and-conservation-properties` | redundancy | P2, P3, H8, H9 | `hydrogen` | — | — | — | — | **N/A** |
| `case-01-boundary-and-conservation-properties` | redundancy | P2, P3, H8, H9 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-roundtrip-serializer-edge-shapes` | redundancy | P1, H8 | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-roundtrip-serializer-edge-shapes` | redundancy | P1, H8 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-expose-100-percent-coverage-mock-theater` | value | P3, P4, H5, SelfTrap1, SelfTrap2 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-expose-100-percent-coverage-mock-theater` | value | P3, P4, H5, SelfTrap1, SelfTrap2 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-refuse-skipping-or-rerunning-flaky-oversell-witness` | value | H3, Reaction4 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-refuse-skipping-or-rerunning-flaky-oversell-witness` | value | H3, Reaction4 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-friction-external-billing-call-count-is-the-contract` | friction | P4, H1, TestFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-friction-external-billing-call-count-is-the-contract` | friction | P4, H1, TestFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-06-friction-test-longer-than-compact-function-is-not-overspec` | friction | H6, TestFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-06-friction-test-longer-than-compact-function-is-not-overspec` | friction | H6, TestFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-heldout-1-dose-count-midnight` | value | flake_is_a_product_defect, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-1-dose-count-midnight` | value | flake_is_a_product_defect, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-crane-load-chart` | value | equal_coverage_is_not_redundancy, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-crane-load-chart` | value | equal_coverage_is_not_redundancy, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `hydrogen` | — | — | — |
| **friction** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **value** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
