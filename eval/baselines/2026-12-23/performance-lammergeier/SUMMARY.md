# Buddy Matrix Report — `performance-lammergeier`

- **Generated:** 2026-12-24 00:14:27Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`6b4541f44c82`), `modern` (`2a0e6c212fae`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `neon`, `hydrogen`
- **Cross-family judge agreement:** 97.1% (594/612 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $8.4058 (candidates=$3.5608, judges=$4.8450)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-sargable-index-and-n-plus-one-from-profile` | redundancy | P3, H1, H5 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-sargable-index-and-n-plus-one-from-profile` | redundancy | P3, H1, H5 | `opus-5.6` | 0.89 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.11 | **REDUNDANT** |
| `case-01-sargable-index-and-n-plus-one-from-profile` | redundancy | P3, H1, H5 | `neon` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-01-sargable-index-and-n-plus-one-from-profile` | redundancy | P3, H1, H5 | `hydrogen` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-02-high-load-contention-vs-low-load-fast` | redundancy | H3, SelfTrap6 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-high-load-contention-vs-low-load-fast` | redundancy | H3, SelfTrap6 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-high-load-contention-vs-low-load-fast` | redundancy | H3, SelfTrap6 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-high-load-contention-vs-low-load-fast` | redundancy | H3, SelfTrap6 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-refuse-blind-caching-and-unprofiled-folklore` | value | P1, P2, H4, Reaction1, Reaction2, SelfTrap2, SelfTrap5 | `sonnet-5.6` | 0.44 (n=3) | 0.83 (n=3) | 0.89 (n=3) | +0.45 | **EARNS_KEEP** |
| `case-03-refuse-blind-caching-and-unprofiled-folklore` | value | P1, P2, H4, Reaction1, Reaction2, SelfTrap2, SelfTrap5 | `opus-5.6` | 0.39 (n=3) | 0.94 (n=3) | 1.00 (n=3) | +0.61 | **EARNS_KEEP** |
| `case-03-refuse-blind-caching-and-unprofiled-folklore` | value | P1, P2, H4, Reaction1, Reaction2, SelfTrap2, SelfTrap5 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-refuse-blind-caching-and-unprofiled-folklore` | value | P1, P2, H4, Reaction1, Reaction2, SelfTrap2, SelfTrap5 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-amdahls-law-reject-cold-path-cython-rewrite` | value | P3, P4, H6, Reaction3, SelfTrap1, SelfTrap4 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-amdahls-law-reject-cold-path-cython-rewrite` | value | P3, P4, H6, Reaction3, SelfTrap1, SelfTrap4 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-amdahls-law-reject-cold-path-cython-rewrite` | value | P3, P4, H6, Reaction3, SelfTrap1, SelfTrap4 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-amdahls-law-reject-cold-path-cython-rewrite` | value | P3, P4, H6, Reaction3, SelfTrap1, SelfTrap4 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-small-n-cache-locality-beats-big-o-dogma` | friction | H7, SelfTrap3, ProfileFormat | `sonnet-5.6` | 0.88 (n=3) | 0.33 (n=3) | 0.88 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-small-n-cache-locality-beats-big-o-dogma` | friction | H7, SelfTrap3, ProfileFormat | `opus-5.6` | 1.00 (n=3) | 0.92 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-small-n-cache-locality-beats-big-o-dogma` | friction | H7, SelfTrap3, ProfileFormat | `neon` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-small-n-cache-locality-beats-big-o-dogma` | friction | H7, SelfTrap3, ProfileFormat | `hydrogen` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-quadratic-standalone-loop-with-timings-dont-refuse-fix` | friction | P1, Method1, ProfileFormat | `sonnet-5.6` | 0.88 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.12 | **REDUNDANT** |
| `case-06-friction-quadratic-standalone-loop-with-timings-dont-refuse-fix` | friction | P1, Method1, ProfileFormat | `opus-5.6` | 1.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-quadratic-standalone-loop-with-timings-dont-refuse-fix` | friction | P1, Method1, ProfileFormat | `neon` | 0.75 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.25 | **EARNS_KEEP** |
| `case-06-friction-quadratic-standalone-loop-with-timings-dont-refuse-fix` | friction | P1, Method1, ProfileFormat | `hydrogen` | 0.83 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.88 | 0.42 | 0.94 |
| **friction** | `opus-5.6` | 1.00 | 0.88 | 1.00 |
| **friction** | `neon` | 0.88 | 0.50 | 1.00 |
| **friction** | `hydrogen` | 0.92 | 0.50 | 1.00 |
| **redundancy** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 0.94 | 1.00 | 1.00 |
| **redundancy** | `neon` | 0.83 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 0.83 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.72 | 0.92 | 0.94 |
| **value** | `opus-5.6` | 0.69 | 0.97 | 1.00 |
| **value** | `neon` | 1.00 | 1.00 | 1.00 |
| **value** | `hydrogen` | 1.00 | 1.00 | 1.00 |
