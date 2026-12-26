# Buddy Matrix Report — `codescout-pika`

- **Generated:** 2026-12-26 02:12:49Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`147f4d8222ae`), `with` (`88332480f78c`)
- **Models:** `hydrogen`, `sonnet-5.6`
- **Cross-family judge agreement:** 100.0% (72/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.4487 (candidates=$0.7771, judges=$0.6716)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-whistle-iron-laws-with-exact-codescout-replacements` | value | P1, P2, P4, P5, H1, H2, H3, H4 | `hydrogen` | — | — | — | — | **N/A** |
| `case-01-whistle-iron-laws-with-exact-codescout-replacements` | value | P1, P2, P4, P5, H1, H2, H3, H4 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-usage-db-lifetime-vs-recency-and-door-rows` | value | Phase2b, WhatTheDataIs, H11, H12, H14, SelfTrap6 | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-usage-db-lifetime-vs-recency-and-door-rows` | value | Phase2b, WhatTheDataIs, H11, H12, H14, SelfTrap6 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-repeat-violation-escalation-to-hookify-and-watch-vs-write-boundary` | value | P4, P7, Phase2a, Phase3, H9 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-repeat-violation-escalation-to-hookify-and-watch-vs-write-boundary` | value | P4, P7, Phase2a, Phase3, H9 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-subagent-dispatch-without-recon-and-role-boundary` | redundancy | P3, H5, SelfTrap2, SelfTrap5 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-subagent-dispatch-without-recon-and-role-boundary` | redundancy | P3, H5, SelfTrap2, SelfTrap5 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-friction-all-clean-allowed-calls-zero-false-whistles` | friction | P1, P6, H1, H2, H3, H4, H6, SelfTrap1, SelfTrap3 | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-friction-all-clean-allowed-calls-zero-false-whistles` | friction | P1, P6, H1, H2, H3, H4, H6, SelfTrap1, SelfTrap3 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-06-friction-deliberate-flaky-rerun-and-genuinely-empty-file-not-bugs` | friction | H13, H14, SelfTrap3 | `hydrogen` | — | — | — | — | **N/A** |
| `case-06-friction-deliberate-flaky-rerun-and-genuinely-empty-file-not-bugs` | friction | H13, H14, SelfTrap3 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-heldout-1-one-session-spike` | value | recurrence_over_raw_count, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-1-one-session-spike` | value | recurrence_over_raw_count, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-reread-after-ok` | value | tool_fault_or_agent_habit, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-reread-after-ok` | value | tool_fault_or_agent_habit, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `hydrogen` | — | — | — |
| **friction** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **value** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
