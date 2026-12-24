---
kind: entry
status: held
title: 'codescout-companion (10 skills) and legible/explain 2026-12-24 multi-model audit: verify zero friction across 180 cells and sharpen tracker-hygiene D16, explore-project, and explain'
closed: 2026-12-24
created: 2026-12-24
entry_kind: audit
log:
- '2026-12-24 open created codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
- '2026-12-24 open -> held codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
status_since: 2026-12-24
---

**Artifact:** `codescout-companion/skills/*/SKILL.md` (10 skills), `legible/skills/explain/SKILL.md`, and `eval/fixtures/{cc-*,legible-explain}/suite.yaml`

**Symptom:** Following the 12-specialist `buddy` and 3-suite `buddy-surfaces` 2026 modernizations, the remaining 11 skills in `claude-plugins` (`codescout-companion`'s 10 skills and `legible/explain`) lacked reproducible multi-model 3-axis (`value`, `redundancy`, `friction`) evaluation suites across `claude-sonnet-5-6`, `claude-opus-5-6`, `gemini-4-hydrogen-high`, and `gemini-4-neon-high`.

**Gap:** Empirical 4-model (`n=3`) baseline runs across 11 newly validated suites (`94/94` canaries PASS) confirmed `0/180` `FRICTION` cells and massive `+0.79..+1.00` `EARNS_KEEP` value across all 11 operational skills, while surfacing three narrow clarity/bloat soft spots: (1) `tracker-hygiene` `D16` (`0.17` on Hydrogen, `0.50` on Neon) did not explicitly state verifying entries against live code/state before presenting evidence to the operator; (2) `explore-project` (`104` lines) carried historical session-log notes in agent-facing text and soft read-only `file:line` wording; (3) `legible/explain` (`0.83–0.89` on Sonnet/Opus `case-01`) occasionally emitted 29-word compound descriptive sentences or rewrote unapplied recommendations as already fixed.

**Move:** Author 11 `verify-judge`-validated suites (`cc-*` and `legible-explain`); sharpen `tracker-hygiene/SKILL.md` (`D16` row, keeping file at `15,321 B <= 15,360 B`), trim `explore-project/SKILL.md` (`104 -> 65` lines), and add clause-splitting + realization preservation to `legible/skills/explain/SKILL.md`; re-verify `modern` (`n=3` across all 4 models) and freeze under `eval/baselines/2026-12-24/codescout-companion-and-legible/`.

## Closed

Verified across all 11 suites (`10` `codescout-companion` + `1` `legible/explain`) x 4 frontier models (`claude-sonnet-5-6`, `claude-opus-5-6`, `gemini-4-hydrogen-high`, `gemini-4-neon-high`, `n=3`, `$28.94` spend, frozen in `eval/baselines/2026-12-24/codescout-companion-and-legible/FLEET_SUMMARY.md`):
- **0 `FRICTION` cells across all 180 cells** (`0/556` friction cells across the entire 27-suite repository fleet).
- `cc-tracker-hygiene` `D16` (`Redundancy` axis) jumped `0.67 -> 1.00` (Hydrogen `0.17 -> 1.00`, Neon `0.50 -> 1.00`), Friction `0.88 -> 0.92`, Value `1.00`.
- `cc-explore-project` hit `1.00` on Value, Friction, and Redundancy (`100.0%` judge agreement) with output word count dropping `254w -> 221w` (`-13%`).
- `legible-explain` rose to Value `0.99`, Friction `1.00`, Redundancy `1.00` (`98.8%` judge agreement) with output word count dropping `138w -> 132w`.
- All 8 untouched `codescout-companion` skills (`box-layout`, `export-feedback`, `migrating-trackers`, `reconnaissance`, `research-subagent`, `research-web`, `researcher-mcp`, `spec-drift`) scored `0.97-1.00` Value and `0.96-1.00` Friction (`0` friction cells).
