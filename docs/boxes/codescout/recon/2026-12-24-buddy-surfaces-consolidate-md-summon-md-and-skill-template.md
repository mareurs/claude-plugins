---
kind: entry
status: open
title: 'buddy-surfaces: consolidate.md, summon.md, and skill-template.md hold retired tool names, cancel cache leak, and pre-2026 template rules'
created: 2026-12-24
entry_kind: friction
log:
- '2026-12-24 open created codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
status_since: 2026-12-24
---

**What happened:** Scouting `buddy/commands/*.md` and `buddy/data/*.md` against `buddy/scripts/consolidate.py` and `buddy/scripts/summon_bootstrap.py` uncovered four concrete drifts: (1) `buddy/commands/consolidate.md:74` and `buddy/commands/summon.md:25` prescribe retired `read_markdown` (`mcp__codescout__read_markdown`); (2) `buddy/commands/consolidate.md:98-102` still holds pre-Task-12 scaffolding ("until `render_plan_for_user` is wired") even though `render_plan_for_user` is live at `buddy/scripts/consolidate.py:192`, and `cancel` (`consolidate.md:125`) deletes `.consolidation-plan.md` while leaving `.consolidation-plan.yaml` intact (`apply_plan_from_cache` at `consolidate.py:697-702` reads `.consolidation-plan.yaml`, so a cancelled plan would still apply); (3) `buddy/data/skill-template.md` (283 lines) and `buddy/commands/create.md` still cite retired `owl` instead of `codescout-pika`, recommend verbatim `Report Format` templates without scoping them to formal full-audit reports, and omit `_Applies:` reaction anchors and the `$0..$9` positional-token rule; (4) `buddy/CLAUDE.md:3` still states `9 specialist masters` instead of `12`.

**What I did:** Captured the seam discrepancies before editing; extending `eval/scripts/matrix.py` to support multi-file `skill_paths` and suite `group` filtering so `buddy-surfaces`, `codescout-companion`, and `legible` are empirically measured (`without` vs `old` vs `modern`) and fixed cleanly against the actual Python script contracts and repo test suites.

**Worth keeping:** When modernizing a plugin's skills, always scout its authoring template (`data/skill-template.md`) and companion slash commands (`commands/*.md`) against the Python scripts (`scripts/*.py`) so retired tool names, cache filenames, and pre-modernization anti-patterns do not keep regenerating old drift.
