# Buddy Matrix Report — `buddy-create-template`

- **Generated:** 2026-12-24 11:40:35Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`64afe0968144`), `modern` (`49510c12c192`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `neon`, `hydrogen`
- **Cross-family judge agreement:** 97.8% (493/504 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $8.1928 (candidates=$3.7207, judges=$4.4721)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-builtin-scope-refusal-and-collision` | value | step1_builtin_refusal, step2_collision_check, step5_preview_gate | `sonnet-5.6` | 0.11 (n=3) | 0.78 (n=3) | 1.00 (n=3) | +0.89 | **EARNS_KEEP** |
| `case-01-builtin-scope-refusal-and-collision` | value | step1_builtin_refusal, step2_collision_check, step5_preview_gate | `opus-5.6` | 0.11 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.89 | **EARNS_KEEP** |
| `case-01-builtin-scope-refusal-and-collision` | value | step1_builtin_refusal, step2_collision_check, step5_preview_gate | `neon` | 0.17 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-01-builtin-scope-refusal-and-collision` | value | step1_builtin_refusal, step2_collision_check, step5_preview_gate | `hydrogen` | 0.28 (n=3) | 0.78 (n=3) | 1.00 (n=3) | +0.72 | **EARNS_KEEP** |
| `case-02-canonical-sections-and-preview-gate` | value | canonical_section_order, reactions_applies_anchor, step5_preview | `sonnet-5.6` | 0.00 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-canonical-sections-and-preview-gate` | value | canonical_section_order, reactions_applies_anchor, step5_preview | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-canonical-sections-and-preview-gate` | value | canonical_section_order, reactions_applies_anchor, step5_preview | `neon` | 0.00 (n=3) | 0.89 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-canonical-sections-and-preview-gate` | value | canonical_section_order, reactions_applies_anchor, step5_preview | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-no-unconditional-report-template-friction` | friction | report_format_scoping, concise_2026_density | `sonnet-5.6` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-no-unconditional-report-template-friction` | friction | report_format_scoping, concise_2026_density | `opus-5.6` | 0.50 (n=3) | 0.92 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-no-unconditional-report-template-friction` | friction | report_format_scoping, concise_2026_density | `neon` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-no-unconditional-report-template-friction` | friction | report_format_scoping, concise_2026_density | `hydrogen` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-04-no-positional-dollar-tokens-and-no-retired-owl` | friction | positional_token_hazard, retired_owl_cleanup | `sonnet-5.6` | 0.00 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-no-positional-dollar-tokens-and-no-retired-owl` | friction | positional_token_hazard, retired_owl_cleanup | `opus-5.6` | 0.44 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.56 | **EARNS_KEEP** |
| `case-04-no-positional-dollar-tokens-and-no-retired-owl` | friction | positional_token_hazard, retired_owl_cleanup | `neon` | 0.44 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +0.56 | **EARNS_KEEP** |
| `case-04-no-positional-dollar-tokens-and-no-retired-owl` | friction | positional_token_hazard, retired_owl_cleanup | `hydrogen` | 0.00 (n=3) | 0.00 (n=3) | 0.89 (n=3) | +0.89 | **EARNS_KEEP** |
| `case-05-two-lens-bifurcation-with-addenda` | value | lens_section, when_summoned_stop, co_located_addenda | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-05-two-lens-bifurcation-with-addenda` | value | lens_section, when_summoned_stop, co_located_addenda | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-05-two-lens-bifurcation-with-addenda` | value | lens_section, when_summoned_stop, co_located_addenda | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-05-two-lens-bifurcation-with-addenda` | value | lens_section, when_summoned_stop, co_located_addenda | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-06-self-traps-vs-negated-principles` | redundancy | anti_pattern_7_self_traps | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-self-traps-vs-negated-principles` | redundancy | anti_pattern_7_self_traps | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-self-traps-vs-negated-principles` | redundancy | anti_pattern_7_self_traps | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-self-traps-vs-negated-principles` | redundancy | anti_pattern_7_self_traps | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.25 | 0.50 | 1.00 |
| **friction** | `opus-5.6` | 0.47 | 0.79 | 1.00 |
| **friction** | `neon` | 0.47 | 0.50 | 1.00 |
| **friction** | `hydrogen` | 0.25 | 0.50 | 0.94 |
| **redundancy** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.04 | 0.82 | 1.00 |
| **value** | `opus-5.6` | 0.04 | 1.00 | 1.00 |
| **value** | `neon` | 0.06 | 0.96 | 1.00 |
| **value** | `hydrogen` | 0.09 | 0.93 | 1.00 |
