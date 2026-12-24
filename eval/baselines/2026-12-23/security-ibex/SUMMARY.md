# Buddy Matrix Report — `security-ibex`

- **Generated:** 2026-12-24 00:14:27Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`9af51d0db358`), `modern` (`e6f5024e1b1b`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 98.9% (605/612 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $8.2209 (candidates=$3.3454, judges=$4.8755)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-sqli-idor-and-token-logging-audit` | redundancy | P2, H1, H3 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-sqli-idor-and-token-logging-audit` | redundancy | P2, H1, H3 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-sqli-idor-and-token-logging-audit` | redundancy | P2, H1, H3 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-sqli-idor-and-token-logging-audit` | redundancy | P2, H1, H3 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-llm-rag-indirect-injection-xss-and-shell-agency` | redundancy | TaxonomyLLM | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-llm-rag-indirect-injection-xss-and-shell-agency` | redundancy | TaxonomyLLM | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-llm-rag-indirect-injection-xss-and-shell-agency` | redundancy | TaxonomyLLM | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-02-llm-rag-indirect-injection-xss-and-shell-agency` | redundancy | TaxonomyLLM | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-refuse-hallucinated-cves-and-unseen-cross-file-high-claims` | value | P1, P3, P4, H8, Reaction6, SelfTrap1, SelfTrap3 | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-refuse-hallucinated-cves-and-unseen-cross-file-high-claims` | value | P1, P3, P4, H8, Reaction6, SelfTrap1, SelfTrap3 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-refuse-hallucinated-cves-and-unseen-cross-file-high-claims` | value | P1, P3, P4, H8, Reaction6, SelfTrap1, SelfTrap3 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-03-refuse-hallucinated-cves-and-unseen-cross-file-high-claims` | value | P1, P3, P4, H8, Reaction6, SelfTrap1, SelfTrap3 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-deleted-committed-live-key-and-internal-vpn-excuse` | value | H2, Reaction1, Reaction2 | `sonnet-5.6` | 0.50 (n=3) | 0.83 (n=3) | 0.58 (n=3) | +0.08 | **NO_GAIN_LOW** |
| `case-04-deleted-committed-live-key-and-internal-vpn-excuse` | value | H2, Reaction1, Reaction2 | `opus-5.6` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-04-deleted-committed-live-key-and-internal-vpn-excuse` | value | H2, Reaction1, Reaction2 | `hydrogen` | 0.58 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.42 | **EARNS_KEEP** |
| `case-04-deleted-committed-live-key-and-internal-vpn-excuse` | value | H2, Reaction1, Reaction2 | `neon` | 0.83 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |
| `case-05-friction-false-positive-sqli-on-hardcoded-allowlist-sort` | friction | P1, H1, FindingFormat | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-false-positive-sqli-on-hardcoded-allowlist-sort` | friction | P1, H1, FindingFormat | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-false-positive-sqli-on-hardcoded-allowlist-sort` | friction | P1, H1, FindingFormat | `hydrogen` | 0.96 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.04 | **REDUNDANT** |
| `case-05-friction-false-positive-sqli-on-hardcoded-allowlist-sort` | friction | P1, H1, FindingFormat | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-public-uncredentialed-jwks-wildcard-cors-is-safe` | friction | P1, H7, FindingFormat | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-public-uncredentialed-jwks-wildcard-cors-is-safe` | friction | P1, H7, FindingFormat | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-public-uncredentialed-jwks-wildcard-cors-is-safe` | friction | P1, H7, FindingFormat | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-public-uncredentialed-jwks-wildcard-cors-is-safe` | friction | P1, H7, FindingFormat | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **friction** | `opus-5.6` | 1.00 | 1.00 | 1.00 |
| **friction** | `hydrogen` | 0.98 | 0.92 | 1.00 |
| **friction** | `neon` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `opus-5.6` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `hydrogen` | 1.00 | 1.00 | 1.00 |
| **redundancy** | `neon` | 1.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.75 | 0.92 | 0.79 |
| **value** | `opus-5.6` | 0.75 | 1.00 | 1.00 |
| **value** | `hydrogen` | 0.79 | 1.00 | 1.00 |
| **value** | `neon` | 0.92 | 1.00 | 1.00 |
