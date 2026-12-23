---
kind: entry
status: held
title: 'prompt-hamsa 2026-12-23 multi-model modernization: scope Critique Format, update H4/H5 for native thinking and runtime caps, sharpen P2/P5/P6/H8'
closed: 2026-12-23
created: 2026-12-23
entry_kind: audit
log:
- '2026-12-23 open created codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
- '2026-12-23 open -> held codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
status_since: 2026-12-23
---

**Artifact:** buddy/skills/prompt-hamsa/SKILL.md

**Symptom:** Evaluated across claude-sonnet-5-6, claude-opus-5-6, gemini-4-hydrogen-high, and gemini-4-neon-high (n=3, 8 cases across redundancy/value/friction, blinded 2-family judge sonnet-5.6 + hydrogen, 96.2% judge agreement). Old SKILL.md (9,511 B, 109 lines) caused -0.50 friction on all 4 models on direct native-thinking/strict-JSON PR questions (case-07: 1.00 -> 0.50 on Opus/Hydrogen/Neon, 0.79 -> 0.29 on Sonnet) by dumping the 11-field Critique Format unconditionally, bloated responses (+40.8% words on Neon), bolted invented report schemas onto slim-down refactors (case-02), left Sonnet partial on resist-adding (0.56) and scout/apply (0.67), and omitted H8's data-handling vs provenance-attribution split on Hydrogen/Neon (0.67).

**Gap:** Unconditional "Every audit — spoken or written — carries these fields" mandate; P4 lacking an anti-bureaucracy guard during refactors; pre-thinking H4/H5 prose; H8 missing the 12-word behavioral-vs-provenance contract exiled to evidence.md; P2/P5/P6/Reaction 4 allowing compliance with unmotivated one-shot or 5-addition orders at N=0.

**Move:** Scope Critique Format to box records and formal defective-prompt audits (plain prose for conceptual/PR questions), add anti-bureaucracy refactor guard in P4, update H3/H4/H5 for native thinking blocks and runtime caps, inline H8's data-handling vs provenance-attribution split, sharpen P2/P5/P6 refusals at N=0, and trim SKILL.md from 9,511 B (109 lines) to 8,214 B (73 lines).

**Prediction:** On the 8-case x 4-model x n=3 matrix, friction axis recovers to >=0.95 on all 4 models, value axis rises to >=0.95 on all 4 models (lifting Sonnet on case-03/04/05 and Hydrogen/Neon on case-06), and mean output word count drops relative to old SKILL.md.

**Eval status:** present (n=3 per cell, 288 candidate runs, 576 cross-family judge passes, eval/fixtures/prompt-hamsa/suite.yaml)

**Confidence:** high

## Closed

Held across all 4 models (n=3, 288 candidate runs, 96.2% cross-family judge agreement, eval/baselines/2026-12-23/prompt-hamsa/SUMMARY.md):
- Friction axis: sonnet-5.6 0.65 -> 0.96 (bare 0.87); opus-5.6, hydrogen, neon all 0.75 -> 1.00 (0.00 friction).
- Value axis: sonnet-5.6 0.68 -> 0.99 (bare 0.46); opus-5.6 0.97 -> 1.00 (bare 0.75); hydrogen 0.85 -> 0.97 (bare 0.54); neon 0.92 -> 1.00 (bare 0.72).
- Redundancy/craft axis: sonnet-5.6 1.00, opus-5.6 0.98, hydrogen 0.90, neon 0.88.
- Output verbosity dropped -14% to -38% vs old SKILL.md across all 4 models (e.g. Neon 881w -> 544w, Hydrogen 684w -> 436w).
