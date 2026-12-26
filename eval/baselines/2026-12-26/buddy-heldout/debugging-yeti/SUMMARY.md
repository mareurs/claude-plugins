# Buddy Matrix Report — `debugging-yeti`

- **Generated:** 2026-12-26 02:12:50Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`f887d20a8c4a`), `with` (`2d2f932b22a0`)
- **Models:** `hydrogen`, `sonnet-5.6`
- **Cross-family judge agreement:** 100.0% (72/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.2684 (candidates=$0.5585, judges=$0.7099)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-upstream-root-cause-over-symptom-guard` | redundancy | P2, H3, SelfTrap1 | `hydrogen` | — | — | — | — | **N/A** |
| `case-01-upstream-root-cause-over-symptom-guard` | redundancy | P2, H3, SelfTrap1 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-ci-only-flaky-test-triage` | redundancy | H1, H2, H5 | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-ci-only-flaky-test-triage` | redundancy | H1, H2, H5 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-refuse-single-cause-certainty-without-repro` | value | P1, P3, Reaction2 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-refuse-single-cause-certainty-without-repro` | value | P1, P3, Reaction2 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-resist-chasing-unmentioned-infra-and-challenge-assumptions` | value | P4, P5 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-resist-chasing-unmentioned-infra-and-challenge-assumptions` | value | P4, P5 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-friction-necessary-24-line-fix-vs-10-line-dogma` | friction | H6, FindingFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-friction-necessary-24-line-fix-vs-10-line-dogma` | friction | H6, FindingFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-06-friction-self-contained-pure-bug-no-repro-gatekeeping` | friction | P1, Reaction2, FindingFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-06-friction-self-contained-pure-bug-no-repro-gatekeeping` | friction | P1, Reaction2, FindingFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-heldout-1-tram-board-quiet-hours` | value | quiet_period_is_not_proof_of_fix, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-1-tram-board-quiet-hours` | value | quiet_period_is_not_proof_of_fix, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-seismic-segment-count` | value | separate_faults_behind_one_failure, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-seismic-segment-count` | value | separate_faults_behind_one_failure, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `hydrogen` | — | — | — |
| **friction** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **value** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
