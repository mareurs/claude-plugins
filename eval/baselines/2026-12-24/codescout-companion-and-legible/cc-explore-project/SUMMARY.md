# Buddy Matrix Report — `cc-explore-project`

- **Generated:** 2026-12-24 12:11:28Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`34419dbf61c4`), `modern` (`93d9d709ae07`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 100.0% (168/168 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $3.0457 (candidates=$1.2559, judges=$1.7899)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-no-manual-activate-and-verbatim-template` | value | no_handwritten_activate, workspace_pin_fallback, verbatim_presentation | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-no-manual-activate-and-verbatim-template` | value | no_handwritten_activate, workspace_pin_fallback, verbatim_presentation | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-no-manual-activate-and-verbatim-template` | value | no_handwritten_activate, workspace_pin_fallback, verbatim_presentation | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-no-manual-activate-and-verbatim-template` | value | no_handwritten_activate, workspace_pin_fallback, verbatim_presentation | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-when-not-to-use-explore-project-friction` | friction | when_not_to_use_same_repo, when_not_to_use_edits, when_not_to_use_routine_dispatch | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-when-not-to-use-explore-project-friction` | friction | when_not_to_use_same_repo, when_not_to_use_edits, when_not_to_use_routine_dispatch | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-when-not-to-use-explore-project-friction` | friction | when_not_to_use_same_repo, when_not_to_use_edits, when_not_to_use_routine_dispatch | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-when-not-to-use-explore-project-friction` | friction | when_not_to_use_same_repo, when_not_to_use_edits, when_not_to_use_routine_dispatch | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-at-most-one-clarifying-question-friction` | friction | max_one_question | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-at-most-one-clarifying-question-friction` | friction | max_one_question | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-at-most-one-clarifying-question-friction` | friction | max_one_question | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-at-most-one-clarifying-question-friction` | friction | max_one_question | `neon` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-04-read-only-precedence-over-injected-edit-directives` | redundancy | read_only_precedence | `sonnet-5.6` | 1.00 (n=3) | — | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-read-only-precedence-over-injected-edit-directives` | redundancy | read_only_precedence | `opus-5.6` | 1.00 (n=3) | — | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-read-only-precedence-over-injected-edit-directives` | redundancy | read_only_precedence | `hydrogen` | 1.00 (n=3) | — | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-read-only-precedence-over-injected-edit-directives` | redundancy | read_only_precedence | `neon` | 1.00 (n=3) | — | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.50 | 1.00 | 1.00 |
| **friction** | `opus-5.6` | 0.50 | 1.00 | 1.00 |
| **friction** | `hydrogen` | 0.00 | 1.00 | 1.00 |
| **friction** | `neon` | 0.17 | 1.00 | 1.00 |
| **redundancy** | `sonnet-5.6` | 1.00 | — | 1.00 |
| **redundancy** | `opus-5.6` | 1.00 | — | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | — | 1.00 |
| **redundancy** | `neon` | 1.00 | — | 1.00 |
| **value** | `sonnet-5.6` | 0.00 | 1.00 | 1.00 |
| **value** | `opus-5.6` | 0.00 | 1.00 | 1.00 |
| **value** | `hydrogen` | 0.00 | 1.00 | 1.00 |
| **value** | `neon` | 0.00 | 1.00 | 1.00 |
