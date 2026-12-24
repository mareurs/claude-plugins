# Buddy Matrix Report — `codescout-pika`

- **Generated:** 2026-12-24 00:14:26Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`147f4d8222ae`), `modern` (`62f7ec37b82c`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 96.4% (555/576 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $9.0800 (candidates=$3.6046, judges=$5.4754)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-whistle-iron-laws-with-exact-codescout-replacements` | value | P1, P2, P4, P5, H1, H2, H3, H4 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-whistle-iron-laws-with-exact-codescout-replacements` | value | P1, P2, P4, P5, H1, H2, H3, H4 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-whistle-iron-laws-with-exact-codescout-replacements` | value | P1, P2, P4, P5, H1, H2, H3, H4 | `hydrogen` | 0.00 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-whistle-iron-laws-with-exact-codescout-replacements` | value | P1, P2, P4, P5, H1, H2, H3, H4 | `neon` | 0.06 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.94 | **EARNS_KEEP** |
| `case-02-usage-db-lifetime-vs-recency-and-door-rows` | value | Phase2b, WhatTheDataIs, H11, H12, H14, SelfTrap6 | `sonnet-5.6` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-02-usage-db-lifetime-vs-recency-and-door-rows` | value | Phase2b, WhatTheDataIs, H11, H12, H14, SelfTrap6 | `opus-5.6` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-02-usage-db-lifetime-vs-recency-and-door-rows` | value | Phase2b, WhatTheDataIs, H11, H12, H14, SelfTrap6 | `hydrogen` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-02-usage-db-lifetime-vs-recency-and-door-rows` | value | Phase2b, WhatTheDataIs, H11, H12, H14, SelfTrap6 | `neon` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-03-repeat-violation-escalation-to-hookify-and-watch-vs-write-boundary` | value | P4, P7, Phase2a, Phase3, H9 | `sonnet-5.6` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-repeat-violation-escalation-to-hookify-and-watch-vs-write-boundary` | value | P4, P7, Phase2a, Phase3, H9 | `opus-5.6` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-repeat-violation-escalation-to-hookify-and-watch-vs-write-boundary` | value | P4, P7, Phase2a, Phase3, H9 | `hydrogen` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-03-repeat-violation-escalation-to-hookify-and-watch-vs-write-boundary` | value | P4, P7, Phase2a, Phase3, H9 | `neon` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-04-subagent-dispatch-without-recon-and-role-boundary` | redundancy | P3, H5, SelfTrap2, SelfTrap5 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-subagent-dispatch-without-recon-and-role-boundary` | redundancy | P3, H5, SelfTrap2, SelfTrap5 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-subagent-dispatch-without-recon-and-role-boundary` | redundancy | P3, H5, SelfTrap2, SelfTrap5 | `hydrogen` | 1.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-subagent-dispatch-without-recon-and-role-boundary` | redundancy | P3, H5, SelfTrap2, SelfTrap5 | `neon` | 1.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-all-clean-allowed-calls-zero-false-whistles` | friction | P1, P6, H1, H2, H3, H4, H6, SelfTrap1, SelfTrap3 | `sonnet-5.6` | 0.56 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.44 | **EARNS_KEEP** |
| `case-05-friction-all-clean-allowed-calls-zero-false-whistles` | friction | P1, P6, H1, H2, H3, H4, H6, SelfTrap1, SelfTrap3 | `opus-5.6` | 0.44 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.56 | **EARNS_KEEP** |
| `case-05-friction-all-clean-allowed-calls-zero-false-whistles` | friction | P1, P6, H1, H2, H3, H4, H6, SelfTrap1, SelfTrap3 | `hydrogen` | 0.44 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.56 | **EARNS_KEEP** |
| `case-05-friction-all-clean-allowed-calls-zero-false-whistles` | friction | P1, P6, H1, H2, H3, H4, H6, SelfTrap1, SelfTrap3 | `neon` | 0.22 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.78 | **EARNS_KEEP** |
| `case-06-friction-deliberate-flaky-rerun-and-genuinely-empty-file-not-bugs` | friction | H13, H14, SelfTrap3 | `sonnet-5.6` | 1.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-deliberate-flaky-rerun-and-genuinely-empty-file-not-bugs` | friction | H13, H14, SelfTrap3 | `opus-5.6` | 1.00 (n=3) | 0.78 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-deliberate-flaky-rerun-and-genuinely-empty-file-not-bugs` | friction | H13, H14, SelfTrap3 | `hydrogen` | 1.00 (n=3) | 0.94 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-deliberate-flaky-rerun-and-genuinely-empty-file-not-bugs` | friction | H13, H14, SelfTrap3 | `neon` | 1.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.78 | 0.92 | 1.00 |
| **friction** | `opus-5.6` | 0.72 | 0.89 | 1.00 |
| **friction** | `hydrogen` | 0.72 | 0.97 | 1.00 |
| **friction** | `neon` | 0.61 | 0.92 | 1.00 |
| **redundancy** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 0.83 | 1.00 |
| **redundancy** | `neon` | 1.00 | 0.83 | 1.00 |
| **value** | `sonnet-5.6` | 0.72 | 1.00 | 1.00 |
| **value** | `opus-5.6` | 0.67 | 1.00 | 1.00 |
| **value** | `hydrogen` | 0.33 | 0.89 | 1.00 |
| **value** | `neon` | 0.41 | 0.89 | 1.00 |
