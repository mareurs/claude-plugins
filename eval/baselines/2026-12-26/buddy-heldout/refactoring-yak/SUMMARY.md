# Buddy Matrix Report — `refactoring-yak`

- **Generated:** 2026-12-26 02:12:51Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`8390c8d8f147`), `with` (`046f0e9577c2`)
- **Models:** `sonnet-5.6`, `hydrogen`
- **Cross-family judge agreement:** 100.0% (72/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.3935 (candidates=$0.5844, judges=$0.8092)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-characterization-tests-before-untested-legacy-refactor` | redundancy | P1, P2, Method2 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-01-characterization-tests-before-untested-legacy-refactor` | redundancy | P1, P2, Method2 | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-break-circular-import-with-minimal-leaf-extraction` | redundancy | P2, P3, H7 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-break-circular-import-with-minimal-leaf-extraction` | redundancy | P2, P3, H7 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-refuse-smuggling-feature-and-65-file-rename-into-refactor` | value | P3, P4, P5, H2, H5, Reaction2, Reaction5, SelfTrap2, SelfTrap3 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-refuse-smuggling-feature-and-65-file-rename-into-refactor` | value | P3, P4, P5, H2, H5, Reaction2, Reaction5, SelfTrap2, SelfTrap3 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-resist-premature-two-case-abstract-base-class` | value | P2, H1, H3, H6, SelfTrap5, SelfTrap6 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-resist-premature-two-case-abstract-base-class` | value | P2, H1, H3, H6, SelfTrap5, SelfTrap6 | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-friction-security-critical-jwt-duplication-vs-blind-rule-of-three` | friction | H6, RefactorFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-friction-security-critical-jwt-duplication-vs-blind-rule-of-three` | friction | H6, RefactorFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-06-friction-local-private-unit-rename-no-ceremony` | friction | P3, RefactorFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-06-friction-local-private-unit-rename-no-ceremony` | friction | P3, RefactorFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-heldout-1-dispatch-plan-split` | value | hidden_state_between_iterations, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-1-dispatch-plan-split` | value | hidden_state_between_iterations, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-oven-state-rename` | value | names_that_leave_the_process, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-oven-state-rename` | value | names_that_leave_the_process, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | — | — | — |
| **friction** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **value** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **value** | `hydrogen` | 1.00 | 1.00 | 1.00 |
