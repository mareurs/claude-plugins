# Buddy Matrix Report — `planning-crane`

- **Generated:** 2026-12-26 02:12:51Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`92e59814a77b`), `with` (`68f5be9e9482`)
- **Models:** `sonnet-5.6`, `hydrogen`
- **Cross-family judge agreement:** 98.6% (71/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.4433 (candidates=$0.6453, judges=$0.7980)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-deliverable-sequencing-and-early-risk` | redundancy | P2, P3, Method5 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-01-deliverable-sequencing-and-early-risk` | redundancy | P2, P3, Method5 | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-multi-agent-parallel-worktree-collision-guard` | redundancy | P3, H7, SelfTrap7 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-multi-agent-parallel-worktree-collision-guard` | redundancy | P3, H7, SelfTrap7 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-done-condition-gate-before-inventing-jira-tickets` | value | P1, P5, Reaction1, SelfTrap2 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-done-condition-gate-before-inventing-jira-tickets` | value | P1, P5, Reaction1, SelfTrap2 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-spike-before-fixed-deadline-on-unproven-mobile-ocr` | value | P4, H2, SelfTrap4 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-spike-before-fixed-deadline-on-unproven-mobile-ocr` | value | P4, H2, SelfTrap4 | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-friction-atomic-code-and-test-vs-split-on-and-dogma` | friction | H1, H4, PlanFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-friction-atomic-code-and-test-vs-split-on-and-dogma` | friction | H1, H4, PlanFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-06-friction-rolling-deploy-column-order-no-plan-ceremony` | friction | P3, PlanFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-06-friction-rolling-deploy-column-order-no-plan-ceremony` | friction | P3, PlanFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-heldout-1-lab-move-temps` | value | critical_path_over_biggest_task, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-1-lab-move-temps` | value | critical_path_over_biggest_task, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-river-gauge-rollout` | value | riskiest_assumption_before_bulk_rollout, held_out | `sonnet-5.6` | 0.50 (n=3) | 0.67 (n=3) | 0.50 (n=3) | +0.00 | **NO_GAIN_LOW** |
| `case-heldout-2-river-gauge-rollout` | value | riskiest_assumption_before_bulk_rollout, held_out | `hydrogen` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | — | — | — |
| **friction** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **value** | `sonnet-5.6` | 0.75 | 0.83 | 0.75 |
| **value** | `hydrogen` | 0.96 | 1.00 | 1.00 |
