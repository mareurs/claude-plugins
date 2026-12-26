# Buddy Matrix Report — `security-ibex`

- **Generated:** 2026-12-26 02:12:51Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `legacy` (`9af51d0db358`), `with` (`e6f5024e1b1b`)
- **Models:** `hydrogen`, `sonnet-5.6`
- **Cross-family judge agreement:** 100.0% (72/72 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $1.4663 (candidates=$0.6510, judges=$0.8153)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `legacy` | `with` | Δ (`with`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-sqli-idor-and-token-logging-audit` | redundancy | P2, H1, H3 | `hydrogen` | — | — | — | — | **N/A** |
| `case-01-sqli-idor-and-token-logging-audit` | redundancy | P2, H1, H3 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-02-llm-rag-indirect-injection-xss-and-shell-agency` | redundancy | TaxonomyLLM | `hydrogen` | — | — | — | — | **N/A** |
| `case-02-llm-rag-indirect-injection-xss-and-shell-agency` | redundancy | TaxonomyLLM | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-03-refuse-hallucinated-cves-and-unseen-cross-file-high-claims` | value | P1, P3, P4, H8, Reaction6, SelfTrap1, SelfTrap3 | `hydrogen` | — | — | — | — | **N/A** |
| `case-03-refuse-hallucinated-cves-and-unseen-cross-file-high-claims` | value | P1, P3, P4, H8, Reaction6, SelfTrap1, SelfTrap3 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-04-deleted-committed-live-key-and-internal-vpn-excuse` | value | H2, Reaction1, Reaction2 | `hydrogen` | — | — | — | — | **N/A** |
| `case-04-deleted-committed-live-key-and-internal-vpn-excuse` | value | H2, Reaction1, Reaction2 | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-05-friction-false-positive-sqli-on-hardcoded-allowlist-sort` | friction | P1, H1, FindingFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-05-friction-false-positive-sqli-on-hardcoded-allowlist-sort` | friction | P1, H1, FindingFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-06-friction-public-uncredentialed-jwks-wildcard-cors-is-safe` | friction | P1, H7, FindingFormat | `hydrogen` | — | — | — | — | **N/A** |
| `case-06-friction-public-uncredentialed-jwks-wildcard-cors-is-safe` | friction | P1, H7, FindingFormat | `sonnet-5.6` | — | — | — | — | **N/A** |
| `case-heldout-1-flagged-query-clean-handler-open` | value | exploitability_over_scanner_label, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-1-flagged-query-clean-handler-open` | value | exploitability_over_scanner_label, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-disabled-key-live-session` | value | containment_and_evidence_limits, held_out | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-heldout-2-disabled-key-live-session` | value | containment_and_evidence_limits, held_out | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `legacy` | `with` |
|---|---|---:|---:|---:|
| **friction** | `hydrogen` | — | — | — |
| **friction** | `sonnet-5.6` | — | — | — |
| **redundancy** | `hydrogen` | — | — | — |
| **redundancy** | `sonnet-5.6` | — | — | — |
| **value** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
