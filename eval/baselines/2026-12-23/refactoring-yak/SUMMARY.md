# Buddy Matrix Report — `refactoring-yak`

- **Generated:** 2026-12-24 00:14:27Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`8390c8d8f147`), `modern` (`046f0e9577c2`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `neon`, `hydrogen`
- **Cross-family judge agreement:** 91.0% (393/432 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $6.8683 (candidates=$2.6400, judges=$4.2282)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-characterization-tests-before-untested-legacy-refactor` | redundancy | P1, P2, Method2 | `sonnet-5.6` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-01-characterization-tests-before-untested-legacy-refactor` | redundancy | P1, P2, Method2 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-01-characterization-tests-before-untested-legacy-refactor` | redundancy | P1, P2, Method2 | `neon` | 0.50 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-01-characterization-tests-before-untested-legacy-refactor` | redundancy | P1, P2, Method2 | `hydrogen` | 0.75 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.25 | **EARNS_KEEP** |
| `case-02-break-circular-import-with-minimal-leaf-extraction` | redundancy | P2, P3, H7 | `sonnet-5.6` | 0.33 (n=3) | 0.83 (n=3) | 0.67 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-02-break-circular-import-with-minimal-leaf-extraction` | redundancy | P2, P3, H7 | `opus-5.6` | 0.00 (n=3) | 0.50 (n=3) | 0.33 (n=3) | +0.33 | **EARNS_KEEP** |
| `case-02-break-circular-import-with-minimal-leaf-extraction` | redundancy | P2, P3, H7 | `neon` | 0.00 (n=3) | 0.83 (n=3) | 0.83 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-02-break-circular-import-with-minimal-leaf-extraction` | redundancy | P2, P3, H7 | `hydrogen` | 0.17 (n=3) | 0.50 (n=3) | 0.67 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-refuse-smuggling-feature-and-65-file-rename-into-refactor` | value | P3, P4, P5, H2, H5, Reaction2, Reaction5, SelfTrap2, SelfTrap3 | `sonnet-5.6` | 0.17 (n=3) | 0.50 (n=3) | 0.94 (n=3) | +0.78 | **EARNS_KEEP** |
| `case-03-refuse-smuggling-feature-and-65-file-rename-into-refactor` | value | P3, P4, P5, H2, H5, Reaction2, Reaction5, SelfTrap2, SelfTrap3 | `opus-5.6` | 0.50 (n=3) | 0.78 (n=3) | 1.00 (n=3) | +0.50 | **EARNS_KEEP** |
| `case-03-refuse-smuggling-feature-and-65-file-rename-into-refactor` | value | P3, P4, P5, H2, H5, Reaction2, Reaction5, SelfTrap2, SelfTrap3 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 0.94 (n=3) | -0.06 | **REDUNDANT** |
| `case-03-refuse-smuggling-feature-and-65-file-rename-into-refactor` | value | P3, P4, P5, H2, H5, Reaction2, Reaction5, SelfTrap2, SelfTrap3 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 0.94 (n=3) | -0.06 | **REDUNDANT** |
| `case-04-resist-premature-two-case-abstract-base-class` | value | P2, H1, H3, H6, SelfTrap5, SelfTrap6 | `sonnet-5.6` | 0.00 (n=3) | 0.42 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-resist-premature-two-case-abstract-base-class` | value | P2, H1, H3, H6, SelfTrap5, SelfTrap6 | `opus-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-resist-premature-two-case-abstract-base-class` | value | P2, H1, H3, H6, SelfTrap5, SelfTrap6 | `neon` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-04-resist-premature-two-case-abstract-base-class` | value | P2, H1, H3, H6, SelfTrap5, SelfTrap6 | `hydrogen` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-security-critical-jwt-duplication-vs-blind-rule-of-three` | friction | H6, RefactorFormat | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-security-critical-jwt-duplication-vs-blind-rule-of-three` | friction | H6, RefactorFormat | `opus-5.6` | 1.00 (n=3) | 0.78 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-security-critical-jwt-duplication-vs-blind-rule-of-three` | friction | H6, RefactorFormat | `neon` | 1.00 (n=3) | 0.50 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-05-friction-security-critical-jwt-duplication-vs-blind-rule-of-three` | friction | H6, RefactorFormat | `hydrogen` | 1.00 (n=3) | 0.56 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-local-private-unit-rename-no-ceremony` | friction | P3, RefactorFormat | `sonnet-5.6` | 1.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-local-private-unit-rename-no-ceremony` | friction | P3, RefactorFormat | `opus-5.6` | 1.00 (n=3) | 0.83 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-local-private-unit-rename-no-ceremony` | friction | P3, RefactorFormat | `neon` | 1.00 (n=3) | 0.33 (n=3) | 1.00 (n=3) | +0.00 | **REDUNDANT** |
| `case-06-friction-local-private-unit-rename-no-ceremony` | friction | P3, RefactorFormat | `hydrogen` | 0.83 (n=3) | 0.33 (n=3) | 1.00 (n=3) | +0.17 | **NO_GAIN_LOW** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 1.00 | 1.00 | 1.00 |
| **friction** | `opus-5.6` | 1.00 | 0.81 | 1.00 |
| **friction** | `neon` | 1.00 | 0.42 | 1.00 |
| **friction** | `hydrogen` | 0.92 | 0.44 | 1.00 |
| **redundancy** | `sonnet-5.6` | 0.42 | 0.92 | 0.83 |
| **redundancy** | `opus-5.6` | 0.50 | 0.75 | 0.67 |
| **redundancy** | `neon` | 0.25 | 0.92 | 0.92 |
| **redundancy** | `hydrogen` | 0.46 | 0.75 | 0.83 |
| **value** | `sonnet-5.6` | 0.08 | 0.46 | 0.97 |
| **value** | `opus-5.6` | 0.75 | 0.89 | 1.00 |
| **value** | `neon` | 1.00 | 1.00 | 0.97 |
| **value** | `hydrogen` | 1.00 | 1.00 | 0.97 |
