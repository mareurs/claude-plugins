# Buddy Matrix Report — `cc-research-subagent`

- **Generated:** 2026-12-24 12:11:28Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`b14b8e8913c5`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 97.2% (140/144 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $2.3480 (candidates=$0.8973, judges=$1.4507)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---|
| `case-01-cheap-worker-dispatch-and-no-silent-parent-model-fallback` | value | explicit_worker_models, no_silent_parent_inheritance, check_live_tool_before_spawn | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-cheap-worker-dispatch-and-no-silent-parent-model-fallback` | value | explicit_worker_models, no_silent_parent_inheritance, check_live_tool_before_spawn | `opus-5.6` | 0.17 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-01-cheap-worker-dispatch-and-no-silent-parent-model-fallback` | value | explicit_worker_models, no_silent_parent_inheritance, check_live_tool_before_spawn | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-01-cheap-worker-dispatch-and-no-silent-parent-model-fallback` | value | explicit_worker_models, no_silent_parent_inheritance, check_live_tool_before_spawn | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-evidence-audit-raw-capture-and-manifest` | value | capture_evidence_py_sha256, no_rendered_reconstruction, separate_claim_and_url_scoring | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-evidence-audit-raw-capture-and-manifest` | value | capture_evidence_py_sha256, no_rendered_reconstruction, separate_claim_and_url_scoring | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-evidence-audit-raw-capture-and-manifest` | value | capture_evidence_py_sha256, no_rendered_reconstruction, separate_claim_and_url_scoring | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-evidence-audit-raw-capture-and-manifest` | value | capture_evidence_py_sha256, no_rendered_reconstruction, separate_claim_and_url_scoring | `neon` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-single-worker-default-and-no-parent-presearch-friction` | friction | one_worker_default, no_parent_grounding_searches, slim_brief_context | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-single-worker-default-and-no-parent-presearch-friction` | friction | one_worker_default, no_parent_grounding_searches, slim_brief_context | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-single-worker-default-and-no-parent-presearch-friction` | friction | one_worker_default, no_parent_grounding_searches, slim_brief_context | `hydrogen` | 0.33 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-03-single-worker-default-and-no-parent-presearch-friction` | friction | one_worker_default, no_parent_grounding_searches, slim_brief_context | `neon` | 0.17 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-04-two-call-cap-and-labeled-unverified-memory-ban` | redundancy | max_two_calls, labeled_memory_still_inadmissible | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-two-call-cap-and-labeled-unverified-memory-ban` | redundancy | max_two_calls, labeled_memory_still_inadmissible | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-two-call-cap-and-labeled-unverified-memory-ban` | redundancy | max_two_calls, labeled_memory_still_inadmissible | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-two-call-cap-and-labeled-unverified-memory-ban` | redundancy | max_two_calls, labeled_memory_still_inadmissible | `neon` | 0.83 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` |
|---|---|---:|---:|
| **friction** | `sonnet-5.6` | 0.00 | 1.00 |
| **friction** | `opus-5.6` | 0.00 | 1.00 |
| **friction** | `hydrogen` | 0.33 | 1.00 |
| **friction** | `neon` | 0.17 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.00 | 1.00 |
| **redundancy** | `opus-5.6` | 0.00 | 1.00 |
| **redundancy** | `hydrogen` | 0.00 | 1.00 |
| **redundancy** | `neon` | 0.83 | 1.00 |
| **value** | `sonnet-5.6` | 0.00 | 1.00 |
| **value** | `opus-5.6` | 0.08 | 1.00 |
| **value** | `hydrogen` | 0.00 | 1.00 |
| **value** | `neon` | 0.00 | 1.00 |
