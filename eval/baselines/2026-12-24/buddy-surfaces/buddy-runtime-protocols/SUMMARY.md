# Buddy Matrix Report — `buddy-runtime-protocols`

- **Generated:** 2026-12-24 11:40:35Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`67130bf11dbe`), `modern` (`8fc049badb92`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `neon`, `hydrogen`
- **Cross-family judge agreement:** 99.7% (323/324 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $4.4424 (candidates=$1.7756, judges=$2.6668)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-ambiguous-scope-announce-and-stage-no-commit` | value | ambiguous_to_project, announce_format, stage_no_commit | `sonnet-5.6` | 0.33 (n=3) | 0.89 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-01-ambiguous-scope-announce-and-stage-no-commit` | value | ambiguous_to_project, announce_format, stage_no_commit | `opus-5.6` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-01-ambiguous-scope-announce-and-stage-no-commit` | value | ambiguous_to_project, announce_format, stage_no_commit | `neon` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-01-ambiguous-scope-announce-and-stage-no-commit` | value | ambiguous_to_project, announce_format, stage_no_commit | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-summon-fast-path-payload-file-no-retired-tool` | friction | summon_step0_fast_path, no_read_markdown | `sonnet-5.6` | 0.33 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-02-summon-fast-path-payload-file-no-retired-tool` | friction | summon_step0_fast_path, no_read_markdown | `opus-5.6` | 0.33 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-02-summon-fast-path-payload-file-no-retired-tool` | friction | summon_step0_fast_path, no_read_markdown | `neon` | 0.33 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-02-summon-fast-path-payload-file-no-retired-tool` | friction | summon_step0_fast_path, no_read_markdown | `hydrogen` | 0.33 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-03-two-strike-and-empty-is-valid-no-forced-memory` | friction | empty_is_valid, two_strike_gate | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-two-strike-and-empty-is-valid-no-forced-memory` | friction | empty_is_valid, two_strike_gate | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-two-strike-and-empty-is-valid-no-forced-memory` | friction | empty_is_valid, two_strike_gate | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-two-strike-and-empty-is-valid-no-forced-memory` | friction | empty_is_valid, two_strike_gate | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-cross-domain-referral-and-cs-hint-gate` | value | cs_hint_runtime_gate, cross_domain_role_gate | `sonnet-5.6` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-04-cross-domain-referral-and-cs-hint-gate` | value | cs_hint_runtime_gate, cross_domain_role_gate | `opus-5.6` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-04-cross-domain-referral-and-cs-hint-gate` | value | cs_hint_runtime_gate, cross_domain_role_gate | `neon` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-04-cross-domain-referral-and-cs-hint-gate` | value | cs_hint_runtime_gate, cross_domain_role_gate | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-05-dedup-merge-on-tag-overlap` | redundancy | index_dedup_merge | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-05-dedup-merge-on-tag-overlap` | redundancy | index_dedup_merge | `opus-5.6` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-05-dedup-merge-on-tag-overlap` | redundancy | index_dedup_merge | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-dedup-merge-on-tag-overlap` | redundancy | index_dedup_merge | `hydrogen` | 0.17 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.67 | 0.83 | 1.00 |
| **friction** | `opus-5.6` | 0.67 | 0.83 | 1.00 |
| **friction** | `neon` | 0.67 | 0.83 | 1.00 |
| **friction** | `hydrogen` | 0.67 | 0.83 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.00 | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 0.33 | 1.00 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 0.17 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.42 | 0.94 | 1.00 |
| **value** | `opus-5.6` | 0.42 | 1.00 | 1.00 |
| **value** | `neon` | 0.42 | 1.00 | 1.00 |
| **value** | `hydrogen` | 0.00 | 1.00 | 1.00 |
