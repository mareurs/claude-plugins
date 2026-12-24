---
kind: entry
status: held
title: 'buddy/commands/{focus,legend}.md + remaining plugin surfaces & 5-model routing benchmark: nested-quote SyntaxError, peer-session resolver leak, and keep_frontmatter agent contract'
closed: 2026-12-24
created: 2026-12-24
entry_kind: audit
log:
- '2026-12-24 open created codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
- '2026-12-24 open -> held codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
status_since: 2026-12-24
---

**Artifact:** `buddy/commands/focus.md`, `buddy/commands/legend.md`, `codescout-companion/agents/context-miner.md`, `sdd/skills/sdd-flow/SKILL.md`, `session-bridge/skills/coordinating-sessions/SKILL.md`, and `eval/routing/suite.yaml` (all 25 skill frontmatters)

**Symptom:** Evaluating the remaining `claude-plugins` surfaces across 4 frontier models (`sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`, `n=3`) exposed two real bugs in `buddy/commands/` (`focus.md` nested single quotes `'${CLAUDE_PLUGIN_ROOT}'` inside `python3 -c '...'` silently swallowed by `|| true`; `legend.md` reading last-writer `.buddy/.current_session_id` instead of `resolve_session_id_for_command(project, os.getppid())`), plus frontmatter-stripping hiding the dispatch contract of `codescout-companion/agents/context-miner.md`.

**Gap:** Command markdown inline Python blocks lacked quote-escaping tests, concurrent session state relied on a shared last-writer pointer in `legend.md`, and `eval/scripts/matrix.py` stripped YAML frontmatter from agent definitions whose `description:` and `tools:` fields ARE the subagent contract. In addition, skill trigger accuracy across all 25 skills had not been benchmarked live against a 5-model panel including `gpt-6.2-sol`.

**Move:** Fix `focus.md` double-quoted `"${CLAUDE_PLUGIN_ROOT}"` (removing `|| true`) and `legend.md` `resolve_session_id_for_command` (guarded by `buddy/tests/test_command_snippets.py`); add `keep_frontmatter: true`, `fenced_regex_none`, `compare` drift vs `ABSORBED` classification, and `codex` CLI driver to `eval/scripts/matrix.py`; and add `eval/scripts/routing.py` + `eval/routing/suite.yaml`.

**Prediction:** All 4 remaining surface suites reach `1.00` value and `1.00` friction (`0` friction cells across `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`, `n=3`), bringing the 31-suite repository total to `0/616` friction cells, while the 24-case live routing benchmark achieves `>=95%` accuracy with `0` forbidden internal-skill direct loads across all 5 frontier models.

**Eval status:** present (n=3 across 4 models on 31 suites = 616 cells; n=2 across 5 models on 24 routing cases = 240 calls; dual-judge Opus 5.6 + Neon)

**Confidence:** high

## Closed

Confirmed in `eval/baselines/2026-12-24/remaining-plugins/FLEET_SUMMARY.md` and `eval/baselines/2026-12-24/routing/ROUTING_SUMMARY.md`: all 4 remaining suites (`buddy-secondary-commands`, `cc-context-miner`, `sdd-flow`, `session-bridge-coordinating`) hit 1.00 value and 1.00 friction (0/616 friction cells across all 31 repository suites), and all 5 models (`sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`, `gpt-6.2-sol`) hit 100.0% accuracy (48/48, 0.0% FP, 0 forbidden direct loads) on the 24-case routing suite.
