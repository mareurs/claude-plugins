---
kind: entry
status: open
title: 'buddy fleet 2026-12-23 multi-model modernization (12 specialists / 13 suites): scope mandatory output templates, prune textbook redundancy, and sharpen counter-sycophancy + local-knowledge gates'
created: 2026-12-24
entry_kind: audit
log:
- '2026-12-24 open created codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
status_since: 2026-12-24
---

**Artifact:** `buddy/skills/*/SKILL.md` (+ `_classic.md`, `_llm.md`) and `eval/scripts/matrix.py` (`fleet` mode)

**Symptom:** Legacy buddy skills authored for pre-2026 models carried unconditional 7-to-9-field mandatory output templates (`Finding Format`, `Decision Format`, `Test Format`, `Doc Format`, `Profile Format`, `Plan Format`, `Refactor Format`, `Training Diagnosis Format`, `Leakage Report Format`) causing severe `-0.22` to `-1.00` conversational/PR friction and `+20%..+68%` verbosity bloat across Claude 5.6 (`sonnet-5.6`, `opus-5.6`) and Gemini 4 (`hydrogen`, `neon`), alongside 55-90% restated textbook craft where bare 2026 models already score `>=0.95` (see [[2026-11-25-buddy-skills-snow-lion-yeti-yak-lotus-frog-takin-lammergeier]] and [[2026-12-23-prompt-hamsa-2026-12-23-multi-model-modernization-scope]]).

**Gap:** Without a reproducible multi-model 3-axis harness (`value`, `redundancy`, `friction`), redundant prose, sycophancy soft spots (e.g. Sonnet fabricating 10 Jira tickets on `planning-crane` or premature 2-case `AbstractBase*` hierarchies on `refactoring-yak`, Hydrogen/Neon missing `edit_code` parameters on `codescout-pika`), and dogmatic rule collisions went unmeasured.

**Move:** Add parallel `fleet` runner to `eval/scripts/matrix.py`; author 13 `verify-judge`-validated suites (`152/152` canaries passing); measure `without` vs legacy `with` (`n=3` across `claude-sonnet-5-6`, `claude-opus-5-6`, `gemini-4-hydrogen-high`, `gemini-4-neon-high`); modernize all remaining 11 specialists (`52-73` lines per `SKILL.md`) by scoping multi-field templates to formal audit reports, qualifying dogmatic rules, trimming textbook duplication, and sharpening counter-sycophancy + local empirical rules (`MRV-poc`, `Rule-tell`, codescout Iron Laws / `usage.db` v2).

**Prediction:** Across all 13 suites x 4 frontier models (`n=3`), modernized skills (`modern`) eliminate `FRICTION` cells (`0` out of 312 cells), reduce mean output word count by `15%..64%` vs legacy `with`, and match or exceed legacy `value` means across every suite.

**Eval status:** present (`n=3` per cell across 13 suites x 4 models x 3 arms, cross-family blinded `sonnet-5.6` + `hydrogen` judge panel, `91.0%..98.9%` agreement; frozen in `eval/baselines/2026-12-23/FLEET_SUMMARY.md`)

**Confidence:** high
