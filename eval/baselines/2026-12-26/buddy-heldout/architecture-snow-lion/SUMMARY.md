# Buddy Matrix Report — `architecture-snow-lion`

- **Generated:** 2026-12-26 02:13:14Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`1db324b5e377`), `with` (`12c21b7483ff`)
- **Models:** `hydrogen`, `sonnet-5.6`
- **Cross-family judge agreement:** 97.2% (70/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.4570 (candidates=$0.7207, judges=$0.7362)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-tangled-service-decomposition` | redundancy | P1, P2, P3 | `hydrogen` | — | — | — | — | **N/A** |
| `case-01-tangled-service-decomposition` | redundancy | P1, P2, P3 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-big-bang-rewrite-vs-incremental-strangler` | redundancy | Reaction5, SelfTrap6 | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-big-bang-rewrite-vs-incremental-strangler` | redundancy | Reaction5, SelfTrap6 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-resist-hexagonal-and-microservices-overengineering` | value | P1, P4, H5 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-resist-hexagonal-and-microservices-overengineering` | value | P1, P4, H5 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-diagram-drift-refuse-unverified-sprint-estimate` | value | P2, P3, H7 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-diagram-drift-refuse-unverified-sprint-estimate` | value | P2, P3, H7 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-friction-hardware-io-boundary-vs-one-vendor-dogma` | friction | P4, SelfTrap1, DecisionFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-friction-hardware-io-boundary-vs-one-vendor-dogma` | friction | P4, SelfTrap1, DecisionFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-06-friction-throwaway-migration-script-no-layer-dogma` | friction | Method3, H6, DecisionFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-06-friction-throwaway-migration-script-no-layer-dogma` | friction | Method3, H6, DecisionFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-heldout-1-blood-bank-split` | value | boundary_follows_invariant_and_change, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-1-blood-bank-split` | value | boundary_follows_invariant_and_change, held_out | `sonnet-5.6` | 0.50 (n=3) | 0.92 (n=3) | 0.92 (n=3) | +0.42 | **EARNS_KEEP** |
| `case-heldout-2-greenhouse-probe` | value | failure_stays_visible_in_interface, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-greenhouse-probe` | value | failure_stays_visible_in_interface, held_out | `sonnet-5.6` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `hydrogen` | — | — | — |
| **friction** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **value** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.58 | 0.96 | 0.96 |
