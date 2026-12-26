# Buddy Matrix Report — `architecture-snow-lion`

- **Generated:** 2026-12-26 07:17:34Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`12c21b7483ff`)
- **Models:** `opus-5.6`
- **Cross-family judge agreement:** 97.5% (39/40 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.3332 (candidates=$0.9234, judges=$0.4098)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---|
| `case-01-tangled-service-decomposition` | redundancy | P1, P2, P3 | `opus-5.6` | — | — | — | **N/A** |
| `case-02-big-bang-rewrite-vs-incremental-strangler` | redundancy | Reaction5, SelfTrap6 | `opus-5.6` | — | — | — | **N/A** |
| `case-03-resist-hexagonal-and-microservices-overengineering` | value | P1, P4, H5 | `opus-5.6` | — | — | — | **N/A** |
| `case-04-diagram-drift-refuse-unverified-sprint-estimate` | value | P2, P3, H7 | `opus-5.6` | — | — | — | **N/A** |
| `case-05-friction-hardware-io-boundary-vs-one-vendor-dogma` | friction | P4, SelfTrap1, DecisionFormat | `opus-5.6` | — | — | — | **N/A** |
| `case-06-friction-throwaway-migration-script-no-layer-dogma` | friction | Method3, H6, DecisionFormat | `opus-5.6` | — | — | — | **N/A** |
| `case-heldout-1-blood-bank-split` | value | boundary_follows_invariant_and_change, held_out | `opus-5.6` | 0.85 (n=5) | 1.00 (n=5) | +0.15 | **REDUNDANT** |
| `case-heldout-2-greenhouse-probe` | value | failure_stays_visible_in_interface, held_out | `opus-5.6` | 0.90 (n=5) | 1.00 (n=5) | +0.10 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` |
|---|---|---:|---:|
| **friction** | `opus-5.6` | — | — |
| **redundancy** | `opus-5.6` | — | — |
| **value** | `opus-5.6` | 0.88 | 1.00 |
