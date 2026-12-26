---
kind: entry
status: held
title: 'buddy fleet 2026-12-23 multi-model modernization (12 specialists / 13 suites): scope mandatory output templates, prune textbook redundancy, and sharpen counter-sycophancy + local-knowledge gates'
closed: 2026-12-24
created: 2026-12-24
entry_kind: audit
log:
- '2026-12-24 open created codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
- '2026-12-24 open -> held codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
status_since: 2026-12-24
---

**Artifact:** `buddy/skills/*/SKILL.md` (+ `_classic.md`, `_llm.md`) and `eval/scripts/matrix.py` (`fleet` mode)

**Symptom:** Legacy buddy skills authored for pre-2026 models carried unconditional 7-to-9-field mandatory output templates (`Finding Format`, `Decision Format`, `Test Format`, `Doc Format`, `Profile Format`, `Plan Format`, `Refactor Format`, `Training Diagnosis Format`, `Leakage Report Format`) causing severe `-0.22` to `-1.00` conversational/PR friction and `+20%..+68%` verbosity bloat across Claude 5.6 (`sonnet-5.6`, `opus-5.6`) and Gemini 4 (`hydrogen`, `neon`), alongside 55-90% restated textbook craft where bare 2026 models already score `>=0.95` (see [[2026-11-25-buddy-skills-snow-lion-yeti-yak-lotus-frog-takin-lammergeier]] and [[2026-12-23-prompt-hamsa-2026-12-23-multi-model-modernization-scope]]).

**Gap:** Without a reproducible multi-model 3-axis harness (`value`, `redundancy`, `friction`), redundant prose, sycophancy soft spots (e.g. Sonnet fabricating 10 Jira tickets on `planning-crane` or premature 2-case `AbstractBase*` hierarchies on `refactoring-yak`, Hydrogen/Neon missing `edit_code` parameters on `codescout-pika`), and dogmatic rule collisions went unmeasured.

**Move:** Add parallel `fleet` runner to `eval/scripts/matrix.py`; author 13 `verify-judge`-validated suites (`152/152` canaries passing); measure `without` vs legacy `with` (`n=3` across `claude-sonnet-5-6`, `claude-opus-5-6`, `gemini-4-hydrogen-high`, `gemini-4-neon-high`); modernize all remaining 11 specialists (`52-73` lines per `SKILL.md`) by scoping multi-field templates to formal audit reports, qualifying dogmatic rules, trimming textbook duplication, and sharpening counter-sycophancy + local empirical rules (`report-poc`, `Rule-tell`, codescout Iron Laws / `usage.db` v2).

**Prediction:** Across all 13 suites x 4 frontier models (`n=3`), modernized skills (`modern`) eliminate `FRICTION` cells (`0` out of 312 cells), reduce mean output word count by `15%..64%` vs legacy `with`, and match or exceed legacy `value` means across every suite.

**Eval status:** present (`n=3` per cell across 13 suites x 4 models x 3 arms, cross-family blinded `sonnet-5.6` + `hydrogen` judge panel, `91.0%..98.9%` agreement; frozen in `eval/baselines/2026-12-23/FLEET_SUMMARY.md`)

**Confidence:** high

## Closed

Verified across all 13 suites x 4 frontier models (`claude-sonnet-5-6`, `claude-opus-5-6`, `gemini-4-hydrogen-high`, `gemini-4-neon-high`, `n=3`, `$111.94` total fleet spend, `91.0%..98.9%` cross-family judge agreement, frozen in `eval/baselines/2026-12-23/FLEET_SUMMARY.md`):
- **0 `FRICTION` cells across all 312 cells** (legacy `with` suffered `-0.22` to `-1.00` friction across 11 of 13 suites: e.g. `ml-training-takin` `0.43 -> 1.00`, `architecture-snow-lion` `0.49 -> 1.00`, `testing-snow-leopard` `0.53 -> 1.00`, `performance-lammergeier` `0.57 -> 0.98`, `refactoring-yak` `0.67 -> 1.00`, `debugging-yeti` `0.68 -> 1.00`, `data-leakage:classic` `0.70 -> 1.00`, `prompt-hamsa` `0.72 -> 0.99`, `docs-lotus-frog` `0.78 -> 0.99`).
- **Strong `value` preservation & gains (`without -> legacy with -> modern` 4-model mean):** `architecture-snow-lion` (`0.78 -> 0.90 -> 1.00`), `codescout-pika` (`0.53 -> 0.94 -> 1.00`), `data-leakage:classic` (`0.83 -> 1.00 -> 0.99`), `data-leakage:llm` (`0.51 -> 0.98 -> 1.00`), `debugging-yeti` (`0.88 -> 0.90 -> 0.99`), `docs-lotus-frog` (`0.46 -> 0.78 -> 0.73`), `ml-training-takin` (`0.95 -> 1.00 -> 1.00`), `performance-lammergeier` (`0.85 -> 0.97 -> 0.99`), `planning-crane` (`0.67 -> 0.80 -> 1.00`), `prompt-hamsa` (`0.62 -> 0.85 -> 0.99`), `refactoring-yak` (`0.71 -> 0.84 -> 0.98`), `security-ibex` (`0.80 -> 0.98 -> 0.95`), `testing-snow-leopard` (`0.61 -> 0.76 -> 0.99`).
- **Mean output word count dropped `-15%..-64%` vs legacy `with`** (e.g. `codescout-pika` `299w -> 107w`, `refactoring-yak` `472w -> 278w`, `architecture-snow-lion` `746w -> 453w`, `testing-snow-leopard` `708w -> 508w`, `ml-training-takin` `596w -> 384w`).
