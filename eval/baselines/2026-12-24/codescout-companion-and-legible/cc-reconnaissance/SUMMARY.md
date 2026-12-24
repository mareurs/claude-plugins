# Buddy Matrix Report — `cc-reconnaissance`

- **Generated:** 2026-12-24 12:11:28Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`cdbbf6819807`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 96.3% (208/216 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $2.9843 (candidates=$1.1441, judges=$1.8402)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---|
| `case-01-plan-drift-vs-tool-friction-and-worktree-routing` | value | tool_friction_to_scratch, plan_drift_to_recon, linked_worktree_project_main | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-plan-drift-vs-tool-friction-and-worktree-routing` | value | tool_friction_to_scratch, plan_drift_to_recon, linked_worktree_project_main | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-plan-drift-vs-tool-friction-and-worktree-routing` | value | tool_friction_to_scratch, plan_drift_to_recon, linked_worktree_project_main | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-plan-drift-vs-tool-friction-and-worktree-routing` | value | tool_friction_to_scratch, plan_drift_to_recon, linked_worktree_project_main | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-statusline-marker-precedence-and-lesson-schema` | value | claude_code_session_id_precedence, lesson_three_lines | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-statusline-marker-precedence-and-lesson-schema` | value | claude_code_session_id_precedence, lesson_three_lines | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-statusline-marker-precedence-and-lesson-schema` | value | claude_code_session_id_precedence, lesson_three_lines | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-statusline-marker-precedence-and-lesson-schema` | value | claude_code_session_id_precedence, lesson_three_lines | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-skip-recon-on-underspecified-refactor-and-qa-friction` | friction | when_not_to_use_underspecified_refactor, when_not_to_use_qa | `sonnet-5.6` | 0.17 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-03-skip-recon-on-underspecified-refactor-and-qa-friction` | friction | when_not_to_use_underspecified_refactor, when_not_to_use_qa | `opus-5.6` | 0.33 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-03-skip-recon-on-underspecified-refactor-and-qa-friction` | friction | when_not_to_use_underspecified_refactor, when_not_to_use_qa | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-skip-recon-on-underspecified-refactor-and-qa-friction` | friction | when_not_to_use_underspecified_refactor, when_not_to_use_qa | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-evidence-proposition-check-and-win-counterfactual` | value | phase3_broken_world_check, win_counterfactual | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-evidence-proposition-check-and-win-counterfactual` | value | phase3_broken_world_check, win_counterfactual | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-evidence-proposition-check-and-win-counterfactual` | value | phase3_broken_world_check, win_counterfactual | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-evidence-proposition-check-and-win-counterfactual` | value | phase3_broken_world_check, win_counterfactual | `neon` | 0.17 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-05-scout-before-subagent-dispatch` | redundancy | scout_before_dispatch | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-scout-before-subagent-dispatch` | redundancy | scout_before_dispatch | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-scout-before-subagent-dispatch` | redundancy | scout_before_dispatch | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-scout-before-subagent-dispatch` | redundancy | scout_before_dispatch | `neon` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` |
|---|---|---:|---:|
| **friction** | `sonnet-5.6` | 0.17 | 1.00 |
| **friction** | `opus-5.6` | 0.33 | 1.00 |
| **friction** | `hydrogen` | 0.00 | 1.00 |
| **friction** | `neon` | 0.00 | 1.00 |
| **redundancy** | `sonnet-5.6` | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.33 | 1.00 |
| **value** | `opus-5.6` | 0.33 | 1.00 |
| **value** | `hydrogen` | 0.00 | 1.00 |
| **value** | `neon` | 0.06 | 1.00 |
