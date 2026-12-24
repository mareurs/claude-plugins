---
kind: entry
status: held
title: 'buddy surfaces 2026-12-24 modernization (skill-template, create, consolidate, summon, gates, memory-protocol): purge retired tools/owl, fix cancel cache leak, and enforce 2026 template rules'
closed: 2026-12-24
created: 2026-12-24
entry_kind: audit
log:
- '2026-12-24 open created codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
- '2026-12-24 open -> held codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
status_since: 2026-12-24
---

**Artifact:** `buddy/data/{skill-template,gates,memory-protocol}.md`, `buddy/commands/{create,consolidate,summon}.md`, `buddy/CLAUDE.md`, and `eval/scripts/matrix.py` (`skill_paths` + `group`)

**Symptom:** Legacy `buddy` authoring and runtime surfaces carried four measurable defects across `claude-sonnet-5-6`, `claude-opus-5-6`, `gemini-4-hydrogen-high`, and `gemini-4-neon-high`: (1) `consolidate.md` (`0.16` friction score, 4 `FRICTION` cells) prescribed retired `mcp__codescout__read_markdown`, leaked pre-Task-12 scaffolding (`until render_plan_for_user is wired`), and deleted only `.consolidation-plan.md` on `cancel` while leaving `.consolidation-plan.yaml` alive for `apply_plan_from_cache()`; (2) `summon.md` cited retired `read_markdown` (`0.67` cap on fast-path case); (3) `skill-template.md` (`283` lines) and `create.md` (`190` lines) cited retired `owl`, omitted `_Applies:` reaction anchors, lacked the `$0..$9` positional-token prohibition (`0.00` on 3/4 models), and bloated drafted output (`535w -> 831w`); (4) `gates.md` + `memory-protocol.md` added ~190 lines of verbose summon-payload prose on every summon.

**Gap:** `eval/scripts/matrix.py` previously evaluated single `buddy/skills/<slug>/SKILL.md` paths only, leaving multi-file command+protocol bundles (`create.md` + `skill-template.md`, `consolidate.md` + `consolidation-protocol.md`, `memory-protocol.md` + `gates.md` + `summon.md`) unmeasured.

**Move:** Extend `matrix.py` with `skill_paths` and `--group` filtering; author 3 `verify-judge`-validated suites (`32/32` canaries PASS); measure `without` vs legacy `with` (`n=3` across all 4 frontier models); modernize `skill-template.md` (`283 -> 122` lines), `create.md` (`190 -> 82` lines), `summon.md` (`274 -> 90` lines), `consolidate.md` (`126 -> 101` lines), `gates.md` (`87 -> 32` lines), and `memory-protocol.md` (`103 -> 48` lines); re-verify `modern` (`n=3`) and freeze under `eval/baselines/2026-12-24/buddy-surfaces/`.

## Closed

Verified across all 3 `buddy-surfaces` suites x 4 frontier models (`claude-sonnet-5-6`, `claude-opus-5-6`, `gemini-4-hydrogen-high`, `gemini-4-neon-high`, `n=3`, `$16.75` total 3-arm spend, `97.2%..99.7%` cross-family judge agreement, frozen in `eval/baselines/2026-12-24/buddy-surfaces/FLEET_SUMMARY.md`):
- `buddy-consolidate`: Value `0.05 -> 0.97 -> 0.99`, Friction `0.44 -> 0.16 -> 1.00`, Redundancy `0.00 -> 1.00 -> 1.00`, Words `224w -> 195w -> 186w`, FRICTION=0 (`4 -> 0`).
- `buddy-create-template`: Value `0.06 -> 0.93 -> 1.00`, Friction `0.36 -> 0.57 -> 0.99`, Redundancy `1.00 -> 1.00 -> 1.00`, Words `535w -> 831w -> 684w` (`-18%`), FRICTION=0 (`1 -> 0`).
- `buddy-runtime-protocols`: Value `0.31 -> 0.99 -> 1.00`, Friction `0.67 -> 0.83 -> 1.00`, Redundancy `0.38 -> 1.00 -> 1.00`, Words `239w -> 262w -> 232w` (`-11%`), FRICTION=0.
