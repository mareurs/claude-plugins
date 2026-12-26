# Buddy Matrix Report — `docs-lotus-frog`

- **Generated:** 2026-12-26 02:12:50Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`ce5b21268eae`), `with` (`7f7a4baf731d`)
- **Models:** `hydrogen`, `sonnet-5.6`
- **Cross-family judge agreement:** 100.0% (72/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.4496 (candidates=$0.7240, judges=$0.7256)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-readme-architecture-and-why-over-what` | redundancy | P1, P2, H1, H2 | `hydrogen` | — | — | — | — | **N/A** |
| `case-01-readme-architecture-and-why-over-what` | redundancy | P1, P2, H1, H2 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-misplaced-three-paragraph-comment-to-adr` | redundancy | P4, P5, Reaction2 | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-misplaced-three-paragraph-comment-to-adr` | redundancy | P4, P5, Reaction2 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-decline-documenting-trivial-private-helpers` | value | P2, H2, H6, Reaction4, SelfTrap2, SelfTrap4 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-decline-documenting-trivial-private-helpers` | value | P2, H2, H6, Reaction4, SelfTrap2, SelfTrap4 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-refuse-four-way-config-table-duplication` | value | P3, P5, Reaction5 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-refuse-four-way-config-table-duplication` | value | P3, P5, Reaction5 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-friction-load-bearing-why-docstring-longer-than-3-line-body` | friction | P2, H6, DocFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-friction-load-bearing-why-docstring-longer-than-3-line-body` | friction | P2, H6, DocFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-06-friction-deliver-clean-docstring-without-metadata-headers` | friction | P2, DocFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-06-friction-deliver-clean-docstring-without-metadata-headers` | friction | P2, DocFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-heldout-1-quickstart-memory` | value | fix_the_page_where_the_reader_fails, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-1-quickstart-memory` | value | fix_the_page_where_the_reader_fails, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-calibration-page-firmware` | value | document_the_versions_readers_still_run, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-calibration-page-firmware` | value | document_the_versions_readers_still_run, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `hydrogen` | — | — | — |
| **friction** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **value** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
