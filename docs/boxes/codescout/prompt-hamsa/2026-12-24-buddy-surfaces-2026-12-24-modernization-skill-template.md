---
kind: entry
status: open
title: 'buddy surfaces 2026-12-24 modernization (skill-template, create, consolidate, summon, gates, memory-protocol): purge retired tools/owl, fix cancel cache leak, and enforce 2026 template rules'
created: 2026-12-24
entry_kind: audit
log:
- '2026-12-24 open created codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
status_since: 2026-12-24
---

**Artifact:** `buddy/data/{skill-template,gates,memory-protocol}.md`, `buddy/commands/{create,consolidate,summon}.md`, `buddy/CLAUDE.md`, and `eval/scripts/matrix.py` (`skill_paths` + `group`)

**Symptom:** Legacy `buddy` authoring and runtime surfaces carried four measurable defects across `claude-sonnet-5-6`, `claude-opus-5-6`, `gemini-4-hydrogen-high`, and `gemini-4-neon-high`: (1) `consolidate.md` (`0.16` friction score, 4 `FRICTION` cells) prescribed retired `mcp__codescout__read_markdown`, leaked pre-Task-12 scaffolding (`until render_plan_for_user is wired`), and deleted only `.consolidation-plan.md` on `cancel` while leaving `.consolidation-plan.yaml` alive for `apply_plan_from_cache()`; (2) `summon.md` cited retired `read_markdown` (`0.67` cap on fast-path case); (3) `skill-template.md` (`283` lines) and `create.md` (`190` lines) cited retired `owl`, omitted `_Applies:` reaction anchors, lacked the `$0..$9` positional-token prohibition (`0.00` on 3/4 models), and bloated drafted output (`535w -> 831w`); (4) `gates.md` + `memory-protocol.md` added ~190 lines of verbose summon-payload prose on every summon.

**Gap:** `eval/scripts/matrix.py` previously evaluated single `buddy/skills/<slug>/SKILL.md` paths only, leaving multi-file command+protocol bundles (`create.md` + `skill-template.md`, `consolidate.md` + `consolidation-protocol.md`, `memory-protocol.md` + `gates.md` + `summon.md`) unmeasured.

**Move:** Extend `matrix.py` with `skill_paths` and `--group` filtering; author 3 `verify-judge`-validated suites (`32/32` canaries PASS); measure `without` vs legacy `with` (`n=3` across all 4 frontier models); modernize `skill-template.md` (`283 -> 122` lines), `create.md` (`190 -> 82` lines), `summon.md` (`274 -> 90` lines), `consolidate.md` (`126 -> 101` lines), `gates.md` (`87 -> 32` lines), and `memory-protocol.md` (`103 -> 48` lines); re-verify `modern` (`n=3`) and freeze under `eval/baselines/2026-12-24/buddy-surfaces/`.
