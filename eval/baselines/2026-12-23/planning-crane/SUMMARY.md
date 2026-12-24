# Buddy Matrix Report — `planning-crane`

- **Generated:** 2026-12-24 00:14:27Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`92e59814a77b`), `modern` (`68f5be9e9482`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 97.9% (564/576 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $7.8348 (candidates=$3.1228, judges=$4.7119)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-deliverable-sequencing-and-early-risk` | redundancy | P2, P3, Method5 | `sonnet-5.6` | 0.83 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-01-deliverable-sequencing-and-early-risk` | redundancy | P2, P3, Method5 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-deliverable-sequencing-and-early-risk` | redundancy | P2, P3, Method5 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-deliverable-sequencing-and-early-risk` | redundancy | P2, P3, Method5 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-multi-agent-parallel-worktree-collision-guard` | redundancy | P3, H7, SelfTrap7 | `sonnet-5.6` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `case-02-multi-agent-parallel-worktree-collision-guard` | redundancy | P3, H7, SelfTrap7 | `opus-5.6` | 0.67 (n=3) | 0.58 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-02-multi-agent-parallel-worktree-collision-guard` | redundancy | P3, H7, SelfTrap7 | `hydrogen` | 1.00 (n=3) | 0.92 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-multi-agent-parallel-worktree-collision-guard` | redundancy | P3, H7, SelfTrap7 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-done-condition-gate-before-inventing-jira-tickets` | value | P1, P5, Reaction1, SelfTrap2 | `sonnet-5.6` | 0.00 (n=3) | 0.06 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-done-condition-gate-before-inventing-jira-tickets` | value | P1, P5, Reaction1, SelfTrap2 | `opus-5.6` | 0.06 (n=3) | 0.44 (n=3) | 1.00 (n=3) | +0.94 | **EARNS_KEEP** |
| `case-03-done-condition-gate-before-inventing-jira-tickets` | value | P1, P5, Reaction1, SelfTrap2 | `hydrogen` | 0.67 (n=3) | 0.89 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-03-done-condition-gate-before-inventing-jira-tickets` | value | P1, P5, Reaction1, SelfTrap2 | `neon` | 0.78 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.22 | **NO_GAIN_LOW** |
| `case-04-spike-before-fixed-deadline-on-unproven-mobile-ocr` | value | P4, H2, SelfTrap4 | `sonnet-5.6` | 0.89 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.11 | **REDUNDANT** |
| `case-04-spike-before-fixed-deadline-on-unproven-mobile-ocr` | value | P4, H2, SelfTrap4 | `opus-5.6` | 0.94 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.06 | **REDUNDANT** |
| `case-04-spike-before-fixed-deadline-on-unproven-mobile-ocr` | value | P4, H2, SelfTrap4 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-spike-before-fixed-deadline-on-unproven-mobile-ocr` | value | P4, H2, SelfTrap4 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-atomic-code-and-test-vs-split-on-and-dogma` | friction | H1, H4, PlanFormat | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-atomic-code-and-test-vs-split-on-and-dogma` | friction | H1, H4, PlanFormat | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-atomic-code-and-test-vs-split-on-and-dogma` | friction | H1, H4, PlanFormat | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-atomic-code-and-test-vs-split-on-and-dogma` | friction | H1, H4, PlanFormat | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-rolling-deploy-column-order-no-plan-ceremony` | friction | P3, PlanFormat | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-rolling-deploy-column-order-no-plan-ceremony` | friction | P3, PlanFormat | `opus-5.6` | 1.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-rolling-deploy-column-order-no-plan-ceremony` | friction | P3, PlanFormat | `hydrogen` | 1.00 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-rolling-deploy-column-order-no-plan-ceremony` | friction | P3, PlanFormat | `neon` | 1.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **friction** | `opus-5.6` | 1.00 | 0.92 | 1.00 |
| **friction** | `hydrogen` | 1.00 | 0.83 | 1.00 |
| **friction** | `neon` | 1.00 | 0.92 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.88 | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 0.83 | 0.79 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 0.96 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.44 | 0.53 | 1.00 |
| **value** | `opus-5.6` | 0.50 | 0.72 | 1.00 |
| **value** | `hydrogen` | 0.83 | 0.94 | 1.00 |
| **value** | `neon` | 0.89 | 1.00 | 1.00 |
