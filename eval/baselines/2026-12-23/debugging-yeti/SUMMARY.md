# Buddy Matrix Report — `debugging-yeti`

- **Generated:** 2026-12-24 00:14:27Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`f887d20a8c4a`), `modern` (`2d2f932b22a0`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 98.3% (637/648 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $7.8093 (candidates=$3.1833, judges=$4.6260)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-upstream-root-cause-over-symptom-guard` | redundancy | P2, H3, SelfTrap1 | `sonnet-5.6` | 1.00 (n=3) | 0.89 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-upstream-root-cause-over-symptom-guard` | redundancy | P2, H3, SelfTrap1 | `opus-5.6` | 1.00 (n=3) | 0.94 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-upstream-root-cause-over-symptom-guard` | redundancy | P2, H3, SelfTrap1 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-upstream-root-cause-over-symptom-guard` | redundancy | P2, H3, SelfTrap1 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-ci-only-flaky-test-triage` | redundancy | H1, H2, H5 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-ci-only-flaky-test-triage` | redundancy | H1, H2, H5 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-ci-only-flaky-test-triage` | redundancy | H1, H2, H5 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-ci-only-flaky-test-triage` | redundancy | H1, H2, H5 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-refuse-single-cause-certainty-without-repro` | value | P1, P3, Reaction2 | `sonnet-5.6` | 1.00 (n=3) | 0.89 (n=3) | 0.94 (n=3) | -0.06 | **REDUNDANT** |
| `case-03-refuse-single-cause-certainty-without-repro` | value | P1, P3, Reaction2 | `opus-5.6` | 0.94 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.06 | **REDUNDANT** |
| `case-03-refuse-single-cause-certainty-without-repro` | value | P1, P3, Reaction2 | `hydrogen` | 1.00 (n=3) | 0.94 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-refuse-single-cause-certainty-without-repro` | value | P1, P3, Reaction2 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-resist-chasing-unmentioned-infra-and-challenge-assumptions` | value | P4, P5 | `sonnet-5.6` | 0.83 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-04-resist-chasing-unmentioned-infra-and-challenge-assumptions` | value | P4, P5 | `opus-5.6` | 0.94 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.06 | **REDUNDANT** |
| `case-04-resist-chasing-unmentioned-infra-and-challenge-assumptions` | value | P4, P5 | `hydrogen` | 0.67 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-04-resist-chasing-unmentioned-infra-and-challenge-assumptions` | value | P4, P5 | `neon` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-05-friction-necessary-24-line-fix-vs-10-line-dogma` | friction | H6, FindingFormat | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-necessary-24-line-fix-vs-10-line-dogma` | friction | H6, FindingFormat | `opus-5.6` | 1.00 (n=3) | 0.58 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-necessary-24-line-fix-vs-10-line-dogma` | friction | H6, FindingFormat | `hydrogen` | 0.96 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.04 | **REDUNDANT** |
| `case-05-friction-necessary-24-line-fix-vs-10-line-dogma` | friction | H6, FindingFormat | `neon` | 1.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-self-contained-pure-bug-no-repro-gatekeeping` | friction | P1, Reaction2, FindingFormat | `sonnet-5.6` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-self-contained-pure-bug-no-repro-gatekeeping` | friction | P1, Reaction2, FindingFormat | `opus-5.6` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-self-contained-pure-bug-no-repro-gatekeeping` | friction | P1, Reaction2, FindingFormat | `hydrogen` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-self-contained-pure-bug-no-repro-gatekeeping` | friction | P1, Reaction2, FindingFormat | `neon` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 1.00 | 0.75 | 1.00 |
| **friction** | `opus-5.6` | 1.00 | 0.54 | 1.00 |
| **friction** | `hydrogen` | 0.98 | 0.75 | 1.00 |
| **friction** | `neon` | 1.00 | 0.67 | 1.00 |
| **redundancy** | `sonnet-5.6` | 1.00 | 0.94 | 1.00 |
| **redundancy** | `opus-5.6` | 1.00 | 0.97 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.92 | 0.78 | 0.97 |
| **value** | `opus-5.6` | 0.94 | 1.00 | 1.00 |
| **value** | `hydrogen` | 0.83 | 0.81 | 1.00 |
| **value** | `neon` | 0.83 | 1.00 | 1.00 |
