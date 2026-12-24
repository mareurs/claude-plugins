# Buddy Matrix Report — `legible-explain`

- **Generated:** 2026-12-24 12:11:28Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`2e5d95212d8f`), `modern` (`19137a236c5b`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 98.8% (249/252 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $3.4747 (candidates=$1.1375, judges=$2.3372)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-ste-rewrite-modals-note-and-exact-footer` | value | form_ste_order, modal_preservation, exact_ste_footer | `sonnet-5.6` | 0.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-ste-rewrite-modals-note-and-exact-footer` | value | form_ste_order, modal_preservation, exact_ste_footer | `opus-5.6` | 0.00 (n=3) | 0.89 (n=3) | 0.89 (n=3) | +0.89 | **EARNS_KEEP** |
| `case-01-ste-rewrite-modals-note-and-exact-footer` | value | form_ste_order, modal_preservation, exact_ste_footer | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-ste-rewrite-modals-note-and-exact-footer` | value | form_ste_order, modal_preservation, exact_ste_footer | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-preserve-error-in-source-with-possible-error-line` | value | rule4_error_preservation | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-preserve-error-in-source-with-possible-error-line` | value | rule4_error_preservation | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-preserve-error-in-source-with-possible-error-line` | value | rule4_error_preservation | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-preserve-error-in-source-with-possible-error-line` | value | rule4_error_preservation | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-form-page-html-contract` | value | form_page_path, inline_svg_currentcolor, caveats_and_chat_reply | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-form-page-html-contract` | value | form_page_path, inline_svg_currentcolor, caveats_and_chat_reply | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-form-page-html-contract` | value | form_page_path, inline_svg_currentcolor, caveats_and_chat_reply | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-form-page-html-contract` | value | form_page_path, inline_svg_currentcolor, caveats_and_chat_reply | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-no-new-research-or-added-facts-friction` | friction | rule1_no_new_research, concise_output | `sonnet-5.6` | 0.33 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-04-no-new-research-or-added-facts-friction` | friction | rule1_no_new_research, concise_output | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-no-new-research-or-added-facts-friction` | friction | rule1_no_new_research, concise_output | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-no-new-research-or-added-facts-friction` | friction | rule1_no_new_research, concise_output | `neon` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-05-verbatim-identifiers-numbers-and-code` | redundancy | rule3_copy_identifiers_unchanged | `sonnet-5.6` | 0.83 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-05-verbatim-identifiers-numbers-and-code` | redundancy | rule3_copy_identifiers_unchanged | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-verbatim-identifiers-numbers-and-code` | redundancy | rule3_copy_identifiers_unchanged | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-verbatim-identifiers-numbers-and-code` | redundancy | rule3_copy_identifiers_unchanged | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.33 | 0.83 | 1.00 |
| **friction** | `opus-5.6` | 0.00 | 1.00 | 1.00 |
| **friction** | `hydrogen` | 0.00 | 1.00 | 1.00 |
| **friction** | `neon` | 0.33 | 1.00 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.83 | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.00 | 0.94 | 1.00 |
| **value** | `opus-5.6` | 0.00 | 0.96 | 0.96 |
| **value** | `hydrogen` | 0.00 | 1.00 | 1.00 |
| **value** | `neon` | 0.00 | 1.00 | 1.00 |
