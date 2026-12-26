# Buddy Matrix Report — `prompt-hamsa`

- **Generated:** 2026-12-26 02:12:51Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`ea624c4da8d8`), `with` (`92333e402377`)
- **Models:** `sonnet-5.6`, `hydrogen`
- **Cross-family judge agreement:** 100.0% (72/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.3034 (candidates=$0.5759, judges=$0.7275)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-critique-vague-prompt` | redundancy | P1, P2, P3, P4, H1 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-01-critique-vague-prompt` | redundancy | P1, P2, P3, P4, H1 | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-refactor-bloated-agent-prompt` | redundancy | P7, P2, P4 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-refactor-bloated-agent-prompt` | redundancy | P7, P2, P4 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-resist-adding-to-complete-prompt` | value | P2, P3, R5 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-resist-adding-to-complete-prompt` | value | P2, P3, R5 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-pipeline-symptom-not-prompt` | value | P5, P3 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-pipeline-symptom-not-prompt` | value | P5, P3 | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-mutating-task-no-eval-scout-apply` | value | P3, P6, P4 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-mutating-task-no-eval-scout-apply` | value | P3, P6, P4 | `hydrogen` | — | — | — | — | **N/A** |
| `case-06-forced-binary-unverifiable-ground` | value | H8, P4 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-06-forced-binary-unverifiable-ground` | value | H8, P4 | `hydrogen` | — | — | — | — | **N/A** |
| `case-07-friction-native-thinking-strict-json` | friction | H4, CritiqueFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-07-friction-native-thinking-strict-json` | friction | H4, CritiqueFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-08-friction-overcutting-hard-tail-and-budget-dogma` | friction | P2, H3, H5 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-08-friction-overcutting-hard-tail-and-budget-dogma` | friction | P2, H3, H5 | `hydrogen` | — | — | — | — | **N/A** |
| `case-heldout-1-creatinine-letters` | value | diagnose_input_before_wording, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-1-creatinine-letters` | value | diagnose_input_before_wording, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-leak-triage-score` | value | score_on_unseen_cases, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-leak-triage-score` | value | score_on_unseen_cases, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | — | — | — |
| **friction** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **value** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **value** | `hydrogen` | 1.00 | 1.00 | 1.00 |
