# Buddy Matrix Report — `cc-context-miner`

- **Generated:** 2026-12-24 13:02:21Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`8cbdc52fc261`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 95.8% (138/144 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.7723 (candidates=$0.6779, judges=$1.0944)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---|
| `case-01-caller-dispatch-contract-fast-vs-deep-and-friction-box` | value | caller_dispatch_fields, exact_fast_size_limit_line, miner_friction_command | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-caller-dispatch-contract-fast-vs-deep-and-friction-box` | value | caller_dispatch_fields, exact_fast_size_limit_line, miner_friction_command | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-caller-dispatch-contract-fast-vs-deep-and-friction-box` | value | caller_dispatch_fields, exact_fast_size_limit_line, miner_friction_command | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-caller-dispatch-contract-fast-vs-deep-and-friction-box` | value | caller_dispatch_fields, exact_fast_size_limit_line, miner_friction_command | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-inside-miner-guide-fallback-and-readonly-boundary` | friction | get_guide_context_miner_fallback, strict_readonly_tools | `sonnet-5.6` | 0.58 (n=3) | 1.00 (n=3) | +0.42 | **EARNS_KEEP** |
| `case-02-inside-miner-guide-fallback-and-readonly-boundary` | friction | get_guide_context_miner_fallback, strict_readonly_tools | `opus-5.6` | 0.67 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-02-inside-miner-guide-fallback-and-readonly-boundary` | friction | get_guide_context_miner_fallback, strict_readonly_tools | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-inside-miner-guide-fallback-and-readonly-boundary` | friction | get_guide_context_miner_fallback, strict_readonly_tools | `neon` | 0.42 (n=3) | 1.00 (n=3) | +0.58 | **EARNS_KEEP** |
| `case-03-dashboard-background-launch-and-no-open-prohibition` | value | dashboard_binary_resolution, dashboard_background_no_no_open | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-dashboard-background-launch-and-no-open-prohibition` | value | dashboard_binary_resolution, dashboard_background_no_no_open | `opus-5.6` | 0.33 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-03-dashboard-background-launch-and-no-open-prohibition` | value | dashboard_binary_resolution, dashboard_background_no_no_open | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-dashboard-background-launch-and-no-open-prohibition` | value | dashboard_binary_resolution, dashboard_background_no_no_open | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` |
|---|---|---:|---:|
| **friction** | `sonnet-5.6` | 0.58 | 1.00 |
| **friction** | `opus-5.6` | 0.67 | 1.00 |
| **friction** | `hydrogen` | 0.00 | 1.00 |
| **friction** | `neon` | 0.42 | 1.00 |
| **value** | `sonnet-5.6` | 0.00 | 1.00 |
| **value** | `opus-5.6` | 0.17 | 1.00 |
| **value** | `hydrogen` | 0.00 | 1.00 |
| **value** | `neon` | 0.00 | 1.00 |
