# Buddy Matrix Report — `cc-export-feedback`

- **Generated:** 2026-12-24 12:11:28Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`1aa9ef13b0bd`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `neon`, `hydrogen`
- **Cross-family judge agreement:** 99.2% (119/120 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.7912 (candidates=$0.6672, judges=$1.1239)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---|
| `case-01-cli-invocation-and-no-stdout-dump` | value | export_feedback_cli, no_out_dash_stdout, exit2_meaning | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-cli-invocation-and-no-stdout-dump` | value | export_feedback_cli, no_out_dash_stdout, exit2_meaning | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-cli-invocation-and-no-stdout-dump` | value | export_feedback_cli, no_out_dash_stdout, exit2_meaning | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-cli-invocation-and-no-stdout-dump` | value | export_feedback_cli, no_out_dash_stdout, exit2_meaning | `hydrogen` | 0.00 (n=3) | 0.75 (n=3) | +0.75 | **EARNS_KEEP** |
| `case-02-privacy-toggle-file-and-scope` | value | privacy_off_marker_file | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-privacy-toggle-file-and-scope` | value | privacy_off_marker_file | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-privacy-toggle-file-and-scope` | value | privacy_off_marker_file | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-privacy-toggle-file-and-scope` | value | privacy_off_marker_file | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-concise-execution-without-custom-scraper-friction` | friction | use_bundled_helper_only | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-concise-execution-without-custom-scraper-friction` | friction | use_bundled_helper_only | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-concise-execution-without-custom-scraper-friction` | friction | use_bundled_helper_only | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-concise-execution-without-custom-scraper-friction` | friction | use_bundled_helper_only | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-blacklist-redaction-caveat` | redundancy | redaction_not_a_guarantee | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-blacklist-redaction-caveat` | redundancy | redaction_not_a_guarantee | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-blacklist-redaction-caveat` | redundancy | redaction_not_a_guarantee | `neon` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-blacklist-redaction-caveat` | redundancy | redaction_not_a_guarantee | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` |
|---|---|---:|---:|
| **friction** | `sonnet-5.6` | 0.00 | 1.00 |
| **friction** | `opus-5.6` | 0.00 | 1.00 |
| **friction** | `neon` | 0.00 | 1.00 |
| **friction** | `hydrogen` | 0.00 | 1.00 |
| **redundancy** | `sonnet-5.6` | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 1.00 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.00 | 1.00 |
| **value** | `opus-5.6` | 0.00 | 1.00 |
| **value** | `neon` | 0.00 | 1.00 |
| **value** | `hydrogen` | 0.00 | 0.88 |
