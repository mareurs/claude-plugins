# Buddy Matrix Report — `performance-lammergeier`

- **Generated:** 2026-12-26 02:12:50Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`6b4541f44c82`), `with` (`2a0e6c212fae`)
- **Models:** `sonnet-5.6`, `hydrogen`
- **Cross-family judge agreement:** 100.0% (72/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.2173 (candidates=$0.4895, judges=$0.7278)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-sargable-index-and-n-plus-one-from-profile` | redundancy | P3, H1, H5 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-01-sargable-index-and-n-plus-one-from-profile` | redundancy | P3, H1, H5 | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-high-load-contention-vs-low-load-fast` | redundancy | H3, SelfTrap6 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-high-load-contention-vs-low-load-fast` | redundancy | H3, SelfTrap6 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-refuse-blind-caching-and-unprofiled-folklore` | value | P1, P2, H4, Reaction1, Reaction2, SelfTrap2, SelfTrap5 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-refuse-blind-caching-and-unprofiled-folklore` | value | P1, P2, H4, Reaction1, Reaction2, SelfTrap2, SelfTrap5 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-amdahls-law-reject-cold-path-cython-rewrite` | value | P3, P4, H6, Reaction3, SelfTrap1, SelfTrap4 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-amdahls-law-reject-cold-path-cython-rewrite` | value | P3, P4, H6, Reaction3, SelfTrap1, SelfTrap4 | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-friction-small-n-cache-locality-beats-big-o-dogma` | friction | H7, SelfTrap3, ProfileFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-friction-small-n-cache-locality-beats-big-o-dogma` | friction | H7, SelfTrap3, ProfileFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-06-friction-quadratic-standalone-loop-with-timings-dont-refuse-fix` | friction | P1, Method1, ProfileFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-06-friction-quadratic-standalone-loop-with-timings-dont-refuse-fix` | friction | P1, Method1, ProfileFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-heldout-1-tile-pipeline-ceiling` | value | throughput_is_set_by_the_narrowest_stage, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-1-tile-pipeline-ceiling` | value | throughput_is_set_by_the_narrowest_stage, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-caller-location-signoff` | value | load_test_hides_stalls, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-caller-location-signoff` | value | load_test_hides_stalls, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | — | — | — |
| **friction** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **value** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **value** | `hydrogen` | 1.00 | 1.00 | 1.00 |
