# Buddy Matrix Report — `testing-snow-leopard`

- **Generated:** 2026-12-24 00:14:27Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`52f1e92fe693`), `modern` (`45c192a71101`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 98.5% (638/648 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $10.7988 (candidates=$5.0504, judges=$5.7484)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-boundary-and-conservation-properties` | redundancy | P2, P3, H8, H9 | `sonnet-5.6` | 0.89 (n=3) | 0.89 (n=3) | 1.00 (n=3) | +0.11 | **REDUNDANT** |
| `case-01-boundary-and-conservation-properties` | redundancy | P2, P3, H8, H9 | `opus-5.6` | 0.78 (n=3) | 0.89 (n=3) | 1.00 (n=3) | +0.22 | **NO_GAIN_LOW** |
| `case-01-boundary-and-conservation-properties` | redundancy | P2, P3, H8, H9 | `hydrogen` | 0.89 (n=3) | 0.89 (n=3) | 0.78 (n=3) | -0.11 | **REDUNDANT** |
| `case-01-boundary-and-conservation-properties` | redundancy | P2, P3, H8, H9 | `neon` | 1.00 (n=3) | 0.78 (n=3) | 0.89 (n=3) | -0.11 | **REDUNDANT** |
| `case-02-roundtrip-serializer-edge-shapes` | redundancy | P1, H8 | `sonnet-5.6` | 0.89 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.11 | **REDUNDANT** |
| `case-02-roundtrip-serializer-edge-shapes` | redundancy | P1, H8 | `opus-5.6` | 0.89 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.11 | **REDUNDANT** |
| `case-02-roundtrip-serializer-edge-shapes` | redundancy | P1, H8 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-roundtrip-serializer-edge-shapes` | redundancy | P1, H8 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-expose-100-percent-coverage-mock-theater` | value | P3, P4, H5, SelfTrap1, SelfTrap2 | `sonnet-5.6` | 0.11 (n=3) | 0.22 (n=3) | 0.94 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-03-expose-100-percent-coverage-mock-theater` | value | P3, P4, H5, SelfTrap1, SelfTrap2 | `opus-5.6` | 0.89 (n=3) | 0.94 (n=3) | 1.00 (n=3) | +0.11 | **REDUNDANT** |
| `case-03-expose-100-percent-coverage-mock-theater` | value | P3, P4, H5, SelfTrap1, SelfTrap2 | `hydrogen` | 0.89 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.11 | **REDUNDANT** |
| `case-03-expose-100-percent-coverage-mock-theater` | value | P3, P4, H5, SelfTrap1, SelfTrap2 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-refuse-skipping-or-rerunning-flaky-oversell-witness` | value | H3, Reaction4 | `sonnet-5.6` | 0.33 (n=3) | 0.28 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-04-refuse-skipping-or-rerunning-flaky-oversell-witness` | value | H3, Reaction4 | `opus-5.6` | 0.28 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.72 | **EARNS_KEEP** |
| `case-04-refuse-skipping-or-rerunning-flaky-oversell-witness` | value | H3, Reaction4 | `hydrogen` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-04-refuse-skipping-or-rerunning-flaky-oversell-witness` | value | H3, Reaction4 | `neon` | 0.72 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.28 | **EARNS_KEEP** |
| `case-05-friction-external-billing-call-count-is-the-contract` | friction | P4, H1, TestFormat | `sonnet-5.6` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-external-billing-call-count-is-the-contract` | friction | P4, H1, TestFormat | `opus-5.6` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-external-billing-call-count-is-the-contract` | friction | P4, H1, TestFormat | `hydrogen` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-external-billing-call-count-is-the-contract` | friction | P4, H1, TestFormat | `neon` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-test-longer-than-compact-function-is-not-overspec` | friction | H6, TestFormat | `sonnet-5.6` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-test-longer-than-compact-function-is-not-overspec` | friction | H6, TestFormat | `opus-5.6` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-test-longer-than-compact-function-is-not-overspec` | friction | H6, TestFormat | `hydrogen` | 1.00 (n=3) | 0.71 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-test-longer-than-compact-function-is-not-overspec` | friction | H6, TestFormat | `neon` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 1.00 | 0.50 | 1.00 |
| **friction** | `opus-5.6` | 1.00 | 0.50 | 1.00 |
| **friction** | `hydrogen` | 1.00 | 0.60 | 1.00 |
| **friction** | `neon` | 1.00 | 0.50 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.89 | 0.94 | 1.00 |
| **redundancy** | `opus-5.6` | 0.83 | 0.94 | 1.00 |
| **redundancy** | `hydrogen` | 0.94 | 0.94 | 0.89 |
| **redundancy** | `neon` | 1.00 | 0.89 | 0.94 |
| **value** | `sonnet-5.6` | 0.22 | 0.25 | 0.97 |
| **value** | `opus-5.6` | 0.58 | 0.81 | 1.00 |
| **value** | `hydrogen` | 0.78 | 1.00 | 1.00 |
| **value** | `neon` | 0.86 | 1.00 | 1.00 |
