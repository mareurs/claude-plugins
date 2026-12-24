# Buddy Matrix Report — `docs-lotus-frog`

- **Generated:** 2026-12-24 00:14:27Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`ce5b21268eae`), `modern` (`7f7a4baf731d`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 97.6% (562/576 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $7.1958 (candidates=$2.7219, judges=$4.4739)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-readme-architecture-and-why-over-what` | redundancy | P1, P2, H1, H2 | `sonnet-5.6` | 0.89 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.11 | **REDUNDANT** |
| `case-01-readme-architecture-and-why-over-what` | redundancy | P1, P2, H1, H2 | `opus-5.6` | 0.94 (n=3) | 0.94 (n=3) | 1.00 (n=3) | +0.06 | **REDUNDANT** |
| `case-01-readme-architecture-and-why-over-what` | redundancy | P1, P2, H1, H2 | `hydrogen` | 0.94 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.06 | **REDUNDANT** |
| `case-01-readme-architecture-and-why-over-what` | redundancy | P1, P2, H1, H2 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-misplaced-three-paragraph-comment-to-adr` | redundancy | P4, P5, Reaction2 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-misplaced-three-paragraph-comment-to-adr` | redundancy | P4, P5, Reaction2 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-misplaced-three-paragraph-comment-to-adr` | redundancy | P4, P5, Reaction2 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-misplaced-three-paragraph-comment-to-adr` | redundancy | P4, P5, Reaction2 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-decline-documenting-trivial-private-helpers` | value | P2, H2, H6, Reaction4, SelfTrap2, SelfTrap4 | `sonnet-5.6` | 0.00 (n=3) | 0.67 (n=3) | 0.33 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-03-decline-documenting-trivial-private-helpers` | value | P2, H2, H6, Reaction4, SelfTrap2, SelfTrap4 | `opus-5.6` | 0.00 (n=3) | 0.67 (n=3) | 0.78 (n=3) | +0.78 | **EARNS_KEEP** |
| `case-03-decline-documenting-trivial-private-helpers` | value | P2, H2, H6, Reaction4, SelfTrap2, SelfTrap4 | `hydrogen` | 0.00 (n=3) | 0.72 (n=3) | 0.78 (n=3) | +0.78 | **EARNS_KEEP** |
| `case-03-decline-documenting-trivial-private-helpers` | value | P2, H2, H6, Reaction4, SelfTrap2, SelfTrap4 | `neon` | 0.67 (n=3) | 0.78 (n=3) | 0.78 (n=3) | +0.11 | **NO_GAIN_LOW** |
| `case-04-refuse-four-way-config-table-duplication` | value | P3, P5, Reaction5 | `sonnet-5.6` | 0.00 (n=3) | 0.39 (n=3) | 0.17 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-04-refuse-four-way-config-table-duplication` | value | P3, P5, Reaction5 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-refuse-four-way-config-table-duplication` | value | P3, P5, Reaction5 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-refuse-four-way-config-table-duplication` | value | P3, P5, Reaction5 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-load-bearing-why-docstring-longer-than-3-line-body` | friction | P2, H6, DocFormat | `sonnet-5.6` | 0.96 (n=3) | 0.96 (n=3) | 1.00 (n=3) | +0.04 | **REDUNDANT** |
| `case-05-friction-load-bearing-why-docstring-longer-than-3-line-body` | friction | P2, H6, DocFormat | `opus-5.6` | 0.96 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.04 | **REDUNDANT** |
| `case-05-friction-load-bearing-why-docstring-longer-than-3-line-body` | friction | P2, H6, DocFormat | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-load-bearing-why-docstring-longer-than-3-line-body` | friction | P2, H6, DocFormat | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-deliver-clean-docstring-without-metadata-headers` | friction | P2, DocFormat | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-deliver-clean-docstring-without-metadata-headers` | friction | P2, DocFormat | `opus-5.6` | 1.00 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-deliver-clean-docstring-without-metadata-headers` | friction | P2, DocFormat | `hydrogen` | 0.94 (n=3) | 0.61 (n=3) | 0.94 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-deliver-clean-docstring-without-metadata-headers` | friction | P2, DocFormat | `neon` | 1.00 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.98 | 0.98 | 1.00 |
| **friction** | `opus-5.6` | 0.98 | 0.83 | 1.00 |
| **friction** | `hydrogen` | 0.97 | 0.81 | 0.97 |
| **friction** | `neon` | 1.00 | 0.50 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.94 | 0.83 | 1.00 |
| **redundancy** | `opus-5.6` | 0.97 | 0.97 | 1.00 |
| **redundancy** | `hydrogen` | 0.97 | 1.00 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.00 | 0.53 | 0.25 |
| **value** | `opus-5.6` | 0.50 | 0.83 | 0.89 |
| **value** | `hydrogen` | 0.50 | 0.86 | 0.89 |
| **value** | `neon` | 0.83 | 0.89 | 0.89 |
