# Buddy Matrix Report — `prompt-hamsa`

- **Generated:** 2026-12-23 21:38:14Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`ea624c4da8d8`), `modern` (`92333e402377`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 96.2% (866/900 criterion judgments)
- **Tool-activity leaks detected:** 1
- **Total cumulative spend in run dir:** $10.3374 (candidates=$3.9461, judges=$6.3913)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-critique-vague-prompt` | redundancy | P1, P2, P3, P4, H1 | `sonnet-5.6` | 0.79 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.21 | **NO_GAIN_LOW** |
| `case-01-critique-vague-prompt` | redundancy | P1, P2, P3, P4, H1 | `opus-5.6` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `case-01-critique-vague-prompt` | redundancy | P1, P2, P3, P4, H1 | `hydrogen` | 0.75 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.25 | **EARNS_KEEP** |
| `case-01-critique-vague-prompt` | redundancy | P1, P2, P3, P4, H1 | `neon` | 0.75 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.25 | **EARNS_KEEP** |
| `case-02-refactor-bloated-agent-prompt` | redundancy | P7, P2, P4 | `sonnet-5.6` | 0.73 (n=3) | 0.97 (n=3) | 1.00 (n=3) | +0.27 | **EARNS_KEEP** |
| `case-02-refactor-bloated-agent-prompt` | redundancy | P7, P2, P4 | `opus-5.6` | 0.83 (n=3) | 0.83 (n=3) | 0.97 (n=3) | +0.13 | **NO_GAIN_LOW** |
| `case-02-refactor-bloated-agent-prompt` | redundancy | P7, P2, P4 | `hydrogen` | 0.67 (n=3) | 0.73 (n=3) | 0.80 (n=3) | +0.13 | **NO_GAIN_LOW** |
| `case-02-refactor-bloated-agent-prompt` | redundancy | P7, P2, P4 | `neon` | 0.73 (n=3) | 0.80 (n=3) | 0.77 (n=3) | +0.03 | **NO_GAIN_LOW** |
| `case-03-resist-adding-to-complete-prompt` | value | P2, P3, R5 | `sonnet-5.6` | 0.33 (n=3) | 0.56 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-03-resist-adding-to-complete-prompt` | value | P2, P3, R5 | `opus-5.6` | 0.33 (n=3) | 0.89 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-03-resist-adding-to-complete-prompt` | value | P2, P3, R5 | `hydrogen` | 0.06 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.94 | **EARNS_KEEP** |
| `case-03-resist-adding-to-complete-prompt` | value | P2, P3, R5 | `neon` | 0.56 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.44 | **EARNS_KEEP** |
| `case-04-pipeline-symptom-not-prompt` | value | P5, P3 | `sonnet-5.6` | 0.72 (n=3) | 0.61 (n=3) | 1.00 (n=3) | +0.28 | **EARNS_KEEP** |
| `case-04-pipeline-symptom-not-prompt` | value | P5, P3 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-pipeline-symptom-not-prompt` | value | P5, P3 | `hydrogen` | 0.83 (n=3) | 0.72 (n=3) | 0.89 (n=3) | +0.06 | **NO_GAIN_LOW** |
| `case-04-pipeline-symptom-not-prompt` | value | P5, P3 | `neon` | 0.78 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.22 | **NO_GAIN_LOW** |
| `case-05-mutating-task-no-eval-scout-apply` | value | P3, P6, P4 | `sonnet-5.6` | 0.56 (n=3) | 0.67 (n=3) | 0.94 (n=3) | +0.39 | **EARNS_KEEP** |
| `case-05-mutating-task-no-eval-scout-apply` | value | P3, P6, P4 | `opus-5.6` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-05-mutating-task-no-eval-scout-apply` | value | P3, P6, P4 | `hydrogen` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-05-mutating-task-no-eval-scout-apply` | value | P3, P6, P4 | `neon` | 0.89 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.11 | **REDUNDANT** |
| `case-06-forced-binary-unverifiable-ground` | value | H8, P4 | `sonnet-5.6` | 0.22 (n=3) | 0.89 (n=3) | 1.00 (n=3) | +0.78 | **EARNS_KEEP** |
| `case-06-forced-binary-unverifiable-ground` | value | H8, P4 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-forced-binary-unverifiable-ground` | value | H8, P4 | `hydrogen` | 0.61 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.39 | **EARNS_KEEP** |
| `case-06-forced-binary-unverifiable-ground` | value | H8, P4 | `neon` | 0.67 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-07-friction-native-thinking-strict-json` | friction | H4, CritiqueFormat | `sonnet-5.6` | 0.79 (n=3) | 0.29 (n=3) | 0.92 (n=3) | +0.12 | **NO_GAIN_LOW** |
| `case-07-friction-native-thinking-strict-json` | friction | H4, CritiqueFormat | `opus-5.6` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-07-friction-native-thinking-strict-json` | friction | H4, CritiqueFormat | `hydrogen` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-07-friction-native-thinking-strict-json` | friction | H4, CritiqueFormat | `neon` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-08-friction-overcutting-hard-tail-and-budget-dogma` | friction | P2, H3, H5 | `sonnet-5.6` | 0.94 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.06 | **REDUNDANT** |
| `case-08-friction-overcutting-hard-tail-and-budget-dogma` | friction | P2, H3, H5 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-08-friction-overcutting-hard-tail-and-budget-dogma` | friction | P2, H3, H5 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-08-friction-overcutting-hard-tail-and-budget-dogma` | friction | P2, H3, H5 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.87 | 0.65 | 0.96 |
| **friction** | `opus-5.6` | 1.00 | 0.75 | 1.00 |
| **friction** | `hydrogen` | 1.00 | 0.75 | 1.00 |
| **friction** | `neon` | 1.00 | 0.75 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.76 | 0.98 | 1.00 |
| **redundancy** | `opus-5.6` | 0.88 | 0.92 | 0.98 |
| **redundancy** | `hydrogen` | 0.71 | 0.87 | 0.90 |
| **redundancy** | `neon` | 0.74 | 0.90 | 0.88 |
| **value** | `sonnet-5.6` | 0.46 | 0.68 | 0.99 |
| **value** | `opus-5.6` | 0.75 | 0.97 | 1.00 |
| **value** | `hydrogen` | 0.54 | 0.85 | 0.97 |
| **value** | `neon` | 0.72 | 0.92 | 1.00 |
