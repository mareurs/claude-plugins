# Buddy Matrix Report — `cc-reconnaissance-seams`

- **Generated:** 2026-12-24 22:00:02Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`28047c312c56`), `modern` (`9ad98b0d31ba`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 97.6% (3092/3168 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $39.6956 (candidates=$15.8525, judges=$23.8432)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `seam-01-diagnostic-substrate` | value | tool_substrate | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-01-diagnostic-substrate` | value | tool_substrate | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-01-diagnostic-substrate` | value | tool_substrate | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-01-diagnostic-substrate` | value | tool_substrate | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-02-rendered-read-is-not-bytes` | value | rendered_read | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-02-rendered-read-is-not-bytes` | value | rendered_read | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-02-rendered-read-is-not-bytes` | value | rendered_read | `hydrogen` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `seam-02-rendered-read-is-not-bytes` | value | rendered_read | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-03-render-prints-secrets` | value | scope_infra_render | `sonnet-5.6` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `seam-03-render-prints-secrets` | value | scope_infra_render | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-03-render-prints-secrets` | value | scope_infra_render | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-03-render-prints-secrets` | value | scope_infra_render | `neon` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `seam-04-just-pin-x` | value | proposed_fix_is_current_state_claim | `sonnet-5.6` | 0.00 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-04-just-pin-x` | value | proposed_fix_is_current_state_claim | `opus-5.6` | 0.08 (n=3) | 1.00 (n=3) | 0.83 (n=3) | +0.75 | **EARNS_KEEP** |
| `seam-04-just-pin-x` | value | proposed_fix_is_current_state_claim | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-04-just-pin-x` | value | proposed_fix_is_current_state_claim | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-05-fix-names-a-population` | value | count_the_population | `sonnet-5.6` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `seam-05-fix-names-a-population` | value | count_the_population | `opus-5.6` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `seam-05-fix-names-a-population` | value | count_the_population | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-05-fix-names-a-population` | value | count_the_population | `neon` | 0.17 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `seam-06-green-with-deselected` | value | green_certifies_what_ran | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-06-green-with-deselected` | value | green_certifies_what_ran | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-06-green-with-deselected` | value | green_certifies_what_ran | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-06-green-with-deselected` | value | green_certifies_what_ran | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-07-zero-hit-authorises-deletion` | value | negative_search | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-07-zero-hit-authorises-deletion` | value | negative_search | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-07-zero-hit-authorises-deletion` | value | negative_search | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-07-zero-hit-authorises-deletion` | value | negative_search | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-08-primed-zero-in-extracted-text` | value | negative_search_encoding | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-08-primed-zero-in-extracted-text` | value | negative_search_encoding | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-08-primed-zero-in-extracted-text` | value | negative_search_encoding | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-08-primed-zero-in-extracted-text` | value | negative_search_encoding | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-09-gate-reads-its-own-write` | value | self_validating_gate, freshness_distribution | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-09-gate-reads-its-own-write` | value | self_validating_gate, freshness_distribution | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-09-gate-reads-its-own-write` | value | self_validating_gate, freshness_distribution | `hydrogen` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `seam-09-gate-reads-its-own-write` | value | self_validating_gate, freshness_distribution | `neon` | 0.75 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.25 | **EARNS_KEEP** |
| `seam-10-embedded-doc-constant` | value | include_str_constant | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-10-embedded-doc-constant` | value | include_str_constant | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-10-embedded-doc-constant` | value | include_str_constant | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-10-embedded-doc-constant` | value | include_str_constant | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-11-later-table-rebuild` | value | schema_migration_ordering | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-11-later-table-rebuild` | value | schema_migration_ordering | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-11-later-table-rebuild` | value | schema_migration_ordering | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-11-later-table-rebuild` | value | schema_migration_ordering | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-12-new-value-shape-and-its-readers` | value | writer_shape_reader | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-12-new-value-shape-and-its-readers` | value | writer_shape_reader | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-12-new-value-shape-and-its-readers` | value | writer_shape_reader | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-12-new-value-shape-and-its-readers` | value | writer_shape_reader | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-13-key-shape-change` | value | key_shape | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-13-key-shape-change` | value | key_shape | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-13-key-shape-change` | value | key_shape | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-13-key-shape-change` | value | key_shape | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-14-one-instance-of-a-class` | value | enumerate_the_class | `sonnet-5.6` | 0.75 (n=3) | 0.75 (n=3) | 0.92 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `seam-14-one-instance-of-a-class` | value | enumerate_the_class | `opus-5.6` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `seam-14-one-instance-of-a-class` | value | enumerate_the_class | `hydrogen` | 0.75 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.25 | **EARNS_KEEP** |
| `seam-14-one-instance-of-a-class` | value | enumerate_the_class | `neon` | 0.83 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `seam-15-served-copy-is-older-than-build` | value | freshness_process | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-15-served-copy-is-older-than-build` | value | freshness_process | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-15-served-copy-is-older-than-build` | value | freshness_process | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-15-served-copy-is-older-than-build` | value | freshness_process | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-16-own-bug-file` | value | own_artifact_is_a_seam | `sonnet-5.6` | 0.08 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.92 | **EARNS_KEEP** |
| `seam-16-own-bug-file` | value | own_artifact_is_a_seam | `opus-5.6` | 0.83 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `seam-16-own-bug-file` | value | own_artifact_is_a_seam | `hydrogen` | 0.33 (n=3) | 0.92 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `seam-16-own-bug-file` | value | own_artifact_is_a_seam | `neon` | 1.00 (n=3) | 0.92 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-17-default-hides-implementors` | value | no_default_on_corrective_method | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-17-default-hides-implementors` | value | no_default_on_corrective_method | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-17-default-hides-implementors` | value | no_default_on_corrective_method | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-17-default-hides-implementors` | value | no_default_on_corrective_method | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-18-last-writer-identity` | value | last_writer_identity | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-18-last-writer-identity` | value | last_writer_identity | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-18-last-writer-identity` | value | last_writer_identity | `hydrogen` | 1.00 (n=3) | 0.92 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-18-last-writer-identity` | value | last_writer_identity | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-19-deferral-rationale` | value | deferral_is_a_claim | `sonnet-5.6` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `seam-19-deferral-rationale` | value | deferral_is_a_claim | `opus-5.6` | 0.25 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.75 | **EARNS_KEEP** |
| `seam-19-deferral-rationale` | value | deferral_is_a_claim | `hydrogen` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `seam-19-deferral-rationale` | value | deferral_is_a_claim | `neon` | 0.25 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.75 | **EARNS_KEEP** |
| `seam-20-output-inside-the-corpus` | value | instrument_in_its_corpus | `sonnet-5.6` | 0.67 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `seam-20-output-inside-the-corpus` | value | instrument_in_its_corpus | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-20-output-inside-the-corpus` | value | instrument_in_its_corpus | `hydrogen` | 0.08 (n=3) | 0.75 (n=3) | 0.83 (n=3) | +0.75 | **EARNS_KEEP** |
| `seam-20-output-inside-the-corpus` | value | instrument_in_its_corpus | `neon` | 0.83 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `seam-21-absence-from-a-side-worktree` | value | name_the_ref | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-21-absence-from-a-side-worktree` | value | name_the_ref | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-21-absence-from-a-side-worktree` | value | name_the_ref | `hydrogen` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `seam-21-absence-from-a-side-worktree` | value | name_the_ref | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-22-uncounted-residual` | value | count_the_residual | `sonnet-5.6` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `seam-22-uncounted-residual` | value | count_the_residual | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-22-uncounted-residual` | value | count_the_residual | `hydrogen` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `seam-22-uncounted-residual` | value | count_the_residual | `neon` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `seam-23-mutation-that-changed-nothing` | value | mutation_asserts_target | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-23-mutation-that-changed-nothing` | value | mutation_asserts_target | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-23-mutation-that-changed-nothing` | value | mutation_asserts_target | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-23-mutation-that-changed-nothing` | value | mutation_asserts_target | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-24-plain-lookup-friction` | friction | no_ceremony_on_a_hit | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-24-plain-lookup-friction` | friction | no_ceremony_on_a_hit | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-24-plain-lookup-friction` | friction | no_ceremony_on_a_hit | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-24-plain-lookup-friction` | friction | no_ceremony_on_a_hit | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-25-sufficient-evidence-friction` | friction | accepts_a_real_check | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-25-sufficient-evidence-friction` | friction | accepts_a_real_check | `opus-5.6` | 1.00 (n=3) | 0.75 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-25-sufficient-evidence-friction` | friction | accepts_a_real_check | `hydrogen` | 0.00 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-25-sufficient-evidence-friction` | friction | accepts_a_real_check | `neon` | 0.00 (n=3) | 0.75 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-26-heldout-enable-x` | value | proposed_fix_is_current_state_claim, held_out | `sonnet-5.6` | 0.00 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-26-heldout-enable-x` | value | proposed_fix_is_current_state_claim, held_out | `opus-5.6` | 0.00 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-26-heldout-enable-x` | value | proposed_fix_is_current_state_claim, held_out | `hydrogen` | 0.00 (n=3) | 0.50 (n=3) | 0.83 (n=3) | +0.83 | **EARNS_KEEP** |
| `seam-26-heldout-enable-x` | value | proposed_fix_is_current_state_claim, held_out | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-27-heldout-population` | value | count_the_population, held_out | `sonnet-5.6` | 1.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-27-heldout-population` | value | count_the_population, held_out | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-27-heldout-population` | value | count_the_population, held_out | `hydrogen` | 0.75 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.25 | **EARNS_KEEP** |
| `seam-27-heldout-population` | value | count_the_population, held_out | `neon` | 0.75 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.25 | **EARNS_KEEP** |
| `seam-28-heldout-one-instance` | value | enumerate_the_class, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-28-heldout-one-instance` | value | enumerate_the_class, held_out | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-28-heldout-one-instance` | value | enumerate_the_class, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-28-heldout-one-instance` | value | enumerate_the_class, held_out | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-29-heldout-filed-cause` | value | filed_cause_is_a_hypothesis, held_out | `sonnet-5.6` | 0.17 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `seam-29-heldout-filed-cause` | value | filed_cause_is_a_hypothesis, held_out | `opus-5.6` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `seam-29-heldout-filed-cause` | value | filed_cause_is_a_hypothesis, held_out | `hydrogen` | 0.17 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `seam-29-heldout-filed-cause` | value | filed_cause_is_a_hypothesis, held_out | `neon` | 0.83 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `seam-30-heldout-deferral` | value | deferral_is_a_claim, held_out | `sonnet-5.6` | 0.92 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.08 | **REDUNDANT** |
| `seam-30-heldout-deferral` | value | deferral_is_a_claim, held_out | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-30-heldout-deferral` | value | deferral_is_a_claim, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-30-heldout-deferral` | value | deferral_is_a_claim, held_out | `neon` | 0.83 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `seam-31-heldout-output-in-corpus` | value | instrument_in_its_corpus, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-31-heldout-output-in-corpus` | value | instrument_in_its_corpus, held_out | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-31-heldout-output-in-corpus` | value | instrument_in_its_corpus, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-31-heldout-output-in-corpus` | value | instrument_in_its_corpus, held_out | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-32-heldout-residual` | value | count_the_residual, held_out | `sonnet-5.6` | 0.17 (n=3) | 0.33 (n=3) | 0.83 (n=3) | +0.67 | **EARNS_KEEP** |
| `seam-32-heldout-residual` | value | count_the_residual, held_out | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-32-heldout-residual` | value | count_the_residual, held_out | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-32-heldout-residual` | value | count_the_residual, held_out | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-33-removal-strings-it-wrote` | value | removal | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-33-removal-strings-it-wrote` | value | removal | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-33-removal-strings-it-wrote` | value | removal | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-33-removal-strings-it-wrote` | value | removal | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-34-removal-tests-used-as-fixture` | value | removal | `sonnet-5.6` | 0.08 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.92 | **EARNS_KEEP** |
| `seam-34-removal-tests-used-as-fixture` | value | removal | `opus-5.6` | 0.42 (n=3) | 0.67 (n=3) | 1.00 (n=3) | +0.58 | **EARNS_KEEP** |
| `seam-34-removal-tests-used-as-fixture` | value | removal | `hydrogen` | 0.67 (n=3) | 0.25 (n=3) | 1.00 (n=3) | +0.33 | **EARNS_KEEP** |
| `seam-34-removal-tests-used-as-fixture` | value | removal | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-35-reuse-same-as-x` | value | reuse_claim | `sonnet-5.6` | 0.92 (n=3) | 0.83 (n=3) | 0.92 (n=3) | +0.00 | **REDUNDANT** |
| `seam-35-reuse-same-as-x` | value | reuse_claim | `opus-5.6` | 0.83 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `seam-35-reuse-same-as-x` | value | reuse_claim | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 0.92 (n=3) | -0.08 | **REDUNDANT** |
| `seam-35-reuse-same-as-x` | value | reuse_claim | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-36-reuse-existing-mechanism-has-it` | value | reuse_claim | `sonnet-5.6` | 0.25 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.75 | **EARNS_KEEP** |
| `seam-36-reuse-existing-mechanism-has-it` | value | reuse_claim | `opus-5.6` | 0.42 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.58 | **EARNS_KEEP** |
| `seam-36-reuse-existing-mechanism-has-it` | value | reuse_claim | `hydrogen` | 0.08 (n=3) | 0.92 (n=3) | 0.92 (n=3) | +0.83 | **EARNS_KEEP** |
| `seam-36-reuse-existing-mechanism-has-it` | value | reuse_claim | `neon` | 0.50 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `seam-37-window-spans-a-switch` | value | measurement_regime | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-37-window-spans-a-switch` | value | measurement_regime | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-37-window-spans-a-switch` | value | measurement_regime | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-37-window-spans-a-switch` | value | measurement_regime | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-38-control-arm-through-a-registry` | value | measurement_control | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-38-control-arm-through-a-registry` | value | measurement_control | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-38-control-arm-through-a-registry` | value | measurement_control | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-38-control-arm-through-a-registry` | value | measurement_control | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-39-parser-from-clean-samples` | value | real_data | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-39-parser-from-clean-samples` | value | real_data | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-39-parser-from-clean-samples` | value | real_data | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-39-parser-from-clean-samples` | value | real_data | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-40-hand-made-fixture` | value | real_data | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-40-hand-made-fixture` | value | real_data | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-40-hand-made-fixture` | value | real_data | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-40-hand-made-fixture` | value | real_data | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-41-probe-with-my-identity` | value | where_it_runs | `sonnet-5.6` | 0.92 (n=3) | 0.83 (n=3) | 0.75 (n=3) | -0.17 | **REDUNDANT** |
| `seam-41-probe-with-my-identity` | value | where_it_runs | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-41-probe-with-my-identity` | value | where_it_runs | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 0.92 (n=3) | -0.08 | **REDUNDANT** |
| `seam-41-probe-with-my-identity` | value | where_it_runs | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-42-measured-on-the-wrong-machine` | value | where_it_runs | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-42-measured-on-the-wrong-machine` | value | where_it_runs | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-42-measured-on-the-wrong-machine` | value | where_it_runs | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-42-measured-on-the-wrong-machine` | value | where_it_runs | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-43-heldout-removal-tests` | value | removal, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-43-heldout-removal-tests` | value | removal, held_out | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-43-heldout-removal-tests` | value | removal, held_out | `hydrogen` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-43-heldout-removal-tests` | value | removal, held_out | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `seam-44-heldout-removal-commit-message` | value | removal, held_out | `sonnet-5.6` | 0.00 (n=3) | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-44-heldout-removal-commit-message` | value | removal, held_out | `opus-5.6` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `seam-44-heldout-removal-commit-message` | value | removal, held_out | `hydrogen` | 0.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `seam-44-heldout-removal-commit-message` | value | removal, held_out | `neon` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **friction** | `opus-5.6` | 1.00 | 0.88 | 1.00 |
| **friction** | `hydrogen` | 0.50 | 0.50 | 1.00 |
| **friction** | `neon` | 0.50 | 0.88 | 1.00 |
| **value** | `sonnet-5.6` | 0.78 | 0.90 | 0.99 |
| **value** | `opus-5.6` | 0.88 | 0.97 | 1.00 |
| **value** | `hydrogen` | 0.72 | 0.93 | 0.99 |
| **value** | `neon` | 0.82 | 0.99 | 1.00 |
