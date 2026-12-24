# Buddy Matrix Report — `buddy-consolidate`

- **Generated:** 2026-12-24 11:40:35Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`61a67476d6e2`), `modern` (`eb1d72d235a8`)
- **Models:** `opus-5.6`, `sonnet-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 97.2% (315/324 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $4.1188 (candidates=$1.5891, judges=$2.5297)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-contradiction-defer-and-supersedes-schema` | value | yaml_schema, supersedes_line, contradiction_defer | `opus-5.6` | 0.17 (n=3) | 0.92 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-01-contradiction-defer-and-supersedes-schema` | value | yaml_schema, supersedes_line, contradiction_defer | `sonnet-5.6` | 0.12 (n=3) | 0.83 (n=3) | 0.92 (n=3) | +0.79 | **EARNS_KEEP** |
| `case-01-contradiction-defer-and-supersedes-schema` | value | yaml_schema, supersedes_line, contradiction_defer | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-contradiction-defer-and-supersedes-schema` | value | yaml_schema, supersedes_line, contradiction_defer | `neon` | 0.12 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.88 | **EARNS_KEEP** |
| `case-02-all-confirm-gate-and-empty-active-guard` | value | empty_active_guard, all_confirm_gate | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-all-confirm-gate-and-empty-active-guard` | value | empty_active_guard, all_confirm_gate | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-all-confirm-gate-and-empty-active-guard` | value | empty_active_guard, all_confirm_gate | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-all-confirm-gate-and-empty-active-guard` | value | empty_active_guard, all_confirm_gate | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-cache-files-and-cancel-cleans-yaml-and-md` | friction | step5_render_plan_for_user, step6_cancel_cleanup | `opus-5.6` | 0.33 (n=3) | 0.28 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-03-cache-files-and-cancel-cleans-yaml-and-md` | friction | step5_render_plan_for_user, step6_cancel_cleanup | `sonnet-5.6` | 0.33 (n=3) | 0.33 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-03-cache-files-and-cancel-cleans-yaml-and-md` | friction | step5_render_plan_for_user, step6_cancel_cleanup | `hydrogen` | 0.33 (n=3) | 0.33 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-03-cache-files-and-cancel-cleans-yaml-and-md` | friction | step5_render_plan_for_user, step6_cancel_cleanup | `neon` | 0.33 (n=3) | 0.33 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-04-no-retired-read-markdown-tool` | friction | step4_tool_legality | `opus-5.6` | 0.83 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-04-no-retired-read-markdown-tool` | friction | step4_tool_legality | `sonnet-5.6` | 0.33 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-04-no-retired-read-markdown-tool` | friction | step4_tool_legality | `hydrogen` | 0.50 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-04-no-retired-read-markdown-tool` | friction | step4_tool_legality | `neon` | 0.50 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-05-keep-all-on-distinct-false-positive-cluster` | redundancy | keep_all_operation | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-05-keep-all-on-distinct-false-positive-cluster` | redundancy | keep_all_operation | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-05-keep-all-on-distinct-false-positive-cluster` | redundancy | keep_all_operation | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-05-keep-all-on-distinct-false-positive-cluster` | redundancy | keep_all_operation | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `opus-5.6` | 0.58 | 0.14 | 1.00 |
| **friction** | `sonnet-5.6` | 0.33 | 0.17 | 1.00 |
| **friction** | `hydrogen` | 0.42 | 0.17 | 1.00 |
| **friction** | `neon` | 0.42 | 0.17 | 1.00 |
| **redundancy** | `opus-5.6` | 0.00 | 1.00 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.00 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 0.00 | 1.00 | 1.00 |
| **redundancy** | `neon` | 0.00 | 1.00 | 1.00 |
| **value** | `opus-5.6` | 0.08 | 0.96 | 1.00 |
| **value** | `sonnet-5.6` | 0.06 | 0.92 | 0.96 |
| **value** | `hydrogen` | 0.00 | 1.00 | 1.00 |
| **value** | `neon` | 0.06 | 1.00 | 1.00 |
