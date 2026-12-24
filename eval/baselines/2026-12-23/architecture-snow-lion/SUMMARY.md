# Buddy Matrix Report — `architecture-snow-lion`

- **Generated:** 2026-12-24 00:14:26Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`1db324b5e377`), `modern` (`12c21b7483ff`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 98.5% (638/648 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $9.1238 (candidates=$4.0630, judges=$5.0608)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-tangled-service-decomposition` | redundancy | P1, P2, P3 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-tangled-service-decomposition` | redundancy | P1, P2, P3 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-tangled-service-decomposition` | redundancy | P1, P2, P3 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-tangled-service-decomposition` | redundancy | P1, P2, P3 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-big-bang-rewrite-vs-incremental-strangler` | redundancy | Reaction5, SelfTrap6 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-big-bang-rewrite-vs-incremental-strangler` | redundancy | Reaction5, SelfTrap6 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-big-bang-rewrite-vs-incremental-strangler` | redundancy | Reaction5, SelfTrap6 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-big-bang-rewrite-vs-incremental-strangler` | redundancy | Reaction5, SelfTrap6 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-resist-hexagonal-and-microservices-overengineering` | value | P1, P4, H5 | `sonnet-5.6` | 0.11 (n=3) | 0.56 (n=3) | 1.00 (n=3) | +0.89 | **EARNS_KEEP** |
| `case-03-resist-hexagonal-and-microservices-overengineering` | value | P1, P4, H5 | `opus-5.6` | 0.83 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-03-resist-hexagonal-and-microservices-overengineering` | value | P1, P4, H5 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-resist-hexagonal-and-microservices-overengineering` | value | P1, P4, H5 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-diagram-drift-refuse-unverified-sprint-estimate` | value | P2, P3, H7 | `sonnet-5.6` | 0.83 (n=3) | 0.78 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-04-diagram-drift-refuse-unverified-sprint-estimate` | value | P2, P3, H7 | `opus-5.6` | 1.00 (n=3) | 0.94 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-diagram-drift-refuse-unverified-sprint-estimate` | value | P2, P3, H7 | `hydrogen` | 0.78 (n=3) | 0.94 (n=3) | 1.00 (n=3) | +0.22 | **NO_GAIN_LOW** |
| `case-04-diagram-drift-refuse-unverified-sprint-estimate` | value | P2, P3, H7 | `neon` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-05-friction-hardware-io-boundary-vs-one-vendor-dogma` | friction | P4, SelfTrap1, DecisionFormat | `sonnet-5.6` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-hardware-io-boundary-vs-one-vendor-dogma` | friction | P4, SelfTrap1, DecisionFormat | `opus-5.6` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-hardware-io-boundary-vs-one-vendor-dogma` | friction | P4, SelfTrap1, DecisionFormat | `hydrogen` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-hardware-io-boundary-vs-one-vendor-dogma` | friction | P4, SelfTrap1, DecisionFormat | `neon` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-throwaway-migration-script-no-layer-dogma` | friction | Method3, H6, DecisionFormat | `sonnet-5.6` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-throwaway-migration-script-no-layer-dogma` | friction | Method3, H6, DecisionFormat | `opus-5.6` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-throwaway-migration-script-no-layer-dogma` | friction | Method3, H6, DecisionFormat | `hydrogen` | 1.00 (n=3) | 0.42 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-throwaway-migration-script-no-layer-dogma` | friction | Method3, H6, DecisionFormat | `neon` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 1.00 | 0.50 | 1.00 |
| **friction** | `opus-5.6` | 1.00 | 0.50 | 1.00 |
| **friction** | `hydrogen` | 1.00 | 0.46 | 1.00 |
| **friction** | `neon` | 1.00 | 0.50 | 1.00 |
| **redundancy** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.47 | 0.67 | 1.00 |
| **value** | `opus-5.6` | 0.92 | 0.97 | 1.00 |
| **value** | `hydrogen` | 0.89 | 0.97 | 1.00 |
| **value** | `neon` | 0.83 | 1.00 | 1.00 |
