# Multi-Model Skill & Buddy Evaluation Matrix

Reproducible evaluation harness for every skill, agent, and command surface across `buddy`, `codescout-companion`, `legible`, `session-bridge`, and `sdd` on Claude (`claude -p`), Gemini/Antigravity (`agy --no-server -p`), and OpenAI/Codex (`codex exec`), built to detect **value**, **redundancy**, and **outdated-rule friction** whenever a new frontier model generation ships.

## Suite Groups (`32` suites total)

Each suite (`eval/fixtures/<slug>/suite.yaml`) declares a `group` (filterable via `--group <csv>`), optional multi-file `skill_paths`, and optional `keep_frontmatter: true` (for `agents/*.md` whose caller contract and tool allowlist live in YAML frontmatter):

| Group | Suites | What it covers |
|---|---:|---|
| `buddy` | 13 | All 12 builtin specialists under `buddy/skills/*` (`data-leakage-snow-pheasant` tested across both `classic` and `llm` lenses) |
| `buddy-surfaces` | 4 | Authoring, runtime, and secondary command/protocol bundles (`buddy-create-template`, `buddy-consolidate`, `buddy-runtime-protocols`, `buddy-secondary-commands`) |
| `codescout-companion` | 12 | All 11 skills under `codescout-companion/skills/*` + `agents/context-miner.md` (`cc-context-miner`); `cc-reconnaissance-seams` tests `SKILL.md` with `references/seam-classes.md`, one trap per law plus held-out cases |
| `legible` | 1 | `legible/skills/explain/SKILL.md` (`legible-explain`: `ste` and `page` forms) |
| `session-bridge` | 1 | `session-bridge/skills/coordinating-sessions/SKILL.md` + `commands/sessions.md` (`session-bridge-coordinating`) |
| `sdd` | 1 | `sdd/skills/sdd-flow/SKILL.md` + `commands/{sdd-init,review,approve}.md` (`sdd-flow`) |

These suites run with no tools and one turn, so they show what a model answers with the skill's text, not that a call the skill names works. That is what `tests/acceptance/skill-calls/run.py` measures, with real tools in a throwaway repository.

## Three Evaluation Axes

| Axis | Question | Verdict signal |
|---|---|---|
| `value` | Does the skill still beat a bare frontier model on counter-bias or local rules? | `EARNS_KEEP` (`with - without >= +0.25`) |
| `redundancy` | Does a bare frontier model already ceiling the task without the skill? | `REDUNDANT` (`without >= 0.85`, `\|Δ\| < 0.25`) |
| `friction` | Does an old or dogmatic rule in the skill hurt a new model? | `FRICTION` (`with - without <= -0.20`) |

**A `FRICTION` row is asked again.** `run` and `fleet` buy up to `--confirm-reps` (6) reps of each row that reads `FRICTION`, and only the verdict over all of them counts. Of the five `FRICTION` rows saved up to 2026-12-31, four changed their verdict in more than 20% of resamples.

**A friction case must be easy for the bare model** (mean of the models >= 0.85). Below that, the case tests whether the text teaches the rule. The report names such a case in a note.

**Old text against new text.** With more than one treatment arm, the report's table "Arm against Arm" compares each of them with the last arm, case by case, on the mean of the models: `REGRESSED` at a fall of 0.10 or more. The verdicts above compare only the last arm with `without`, so they do not show such a fall. `claude_md` is compared with `with_claude_md`.

**Money.** `--max-usd` counts every driver: `claude -p` reports its cost, and the tokens of `agy` and `codex` are priced from `LIST_PRICES`. Rows saved before 2026-12-31 hold 0 for those two.

### Isolation & Grading Guarantees

1. **Unconfounded `without` arm:**
   - `claude` driver runs `claude -p --safe-mode --tools "" --no-session-persistence` in an empty temporary directory so installed plugins, `CLAUDE.md`, and hooks cannot leak into the control arm.
   - `agy` driver runs `agy --no-server -p --disable-slash-commands` under an isolated `HOME` (`~/.cache/buddy-eval/agy-clean-home`) containing auth symlinks only and zero `~/.gemini/config/plugins`, preventing `agy` from reading globally installed `SKILL.md` files during `without` runs.
   - `codex` driver runs `codex exec --ignore-user-config --ignore-rules --ephemeral --skip-git-repo-check --no-subagents -s read-only` under an isolated `CODEX_HOME` (`~/.cache/buddy-eval/codex-clean-home`) holding `auth.json` only and zero plugins/skills, writing the active arm preamble into `AGENTS.md`.
2. **Deterministic checks + blinded cross-family judge panel:**
   - Objective regex / code-block / length checks run in Python first (`deterministic` list: `regex_any`, `regex_none`, `fenced_regex_none`, `code_block_word_ratio_le`).
   - Semantic criteria (`rubric` list) are binary (`0` or `1`) with mandatory verbatim evidence quotes and non-empty reasoning, scored blind to arm, model, and skill text by a two-family panel (`sonnet-5.6` + `hydrogen` by default).
3. **Mutated-output judge verification (`verify-judge`):**
   - Every case carries `canary_bad_response` (`<= 0.35`) and `canary_good_response` (`>= 0.85`). `verify-judge` runs across a single suite or an entire `--group` in parallel (`418/418` total canaries verified passing across all 32 suites).

## Commands

```bash
# 0. Periodic full-fleet evaluation across ALL 32 suites (or filter with --group buddy,codescout-companion)
#    Writes per-suite SUMMARY.md + top-level FLEET_SUMMARY.md / fleet_summary.json
BUDDY_EVAL_CLAUDE_CONFIG_DIR="/path/to/clean-claude-config" python3 eval/scripts/matrix.py fleet \
  --run-root ~/.cache/buddy-eval/runs \
  --tag $(date +%Y%m%d) \
  --arms without,with \
  --reps 3 \
  --claude-jobs 14 \
  --agy-jobs 12 \
  --codex-jobs 8 \
  --max-usd 140 --operator-approved-over-30

# 1. Pre-flight: verify rubrics & cross-family judge canaries in parallel for one suite or group
python3 eval/scripts/matrix.py verify-judge --group buddy-surfaces,codescout-companion,legible,session-bridge,sdd

# 2. Run a single suite across the default 4-model panel (sonnet-5.6, opus-5.6, hydrogen, neon)
python3 eval/scripts/matrix.py run eval/fixtures/prompt-hamsa/suite.yaml \
  --run-dir ~/.cache/buddy-eval/runs/prompt-hamsa-$(date +%Y%m%d) \
  --arms without,with \
  --reps 3 \
  --max-usd 15

# 3. Test newly released future models or Codex models dynamically with --model-spec
python3 eval/scripts/matrix.py fleet \
  --group buddy \
  --run-root ~/.cache/buddy-eval/runs-nextgen \
  --model-spec sonnet-6=claude:claude-sonnet-6-0 \
  --model-spec sol=codex:gpt-6.2-sol@high \
  --models sonnet-6,sol,agy:gemini-5-neon-high \
  --arms without,with \
  --reps 3 \
  --max-usd 60 --operator-approved-over-30

# 4. Drift gate against all frozen baselines (flags FRICTION / value drops vs native ABSORBED skills).
#    It counts only the cases with a grade for both arms on both sides (any number of reps) and with the
#    same prompt and rubric, and names the others.
python3 eval/scripts/matrix.py compare \
  eval/baselines/2026-12-23,eval/baselines/2026-12-24 \
  ~/.cache/buddy-eval/runs-nextgen \
  --md-out ~/.cache/buddy-eval/runs-nextgen/DRIFT_REPORT.md \
  --json-out ~/.cache/buddy-eval/runs-nextgen/drift_report.json

# 5. Multi-model skill routing & trigger precision benchmark across all live SKILL.md frontmatters
python3 eval/scripts/routing.py run eval/routing/suite.yaml \
  --run-dir ~/.cache/buddy-eval/routing-$(date +%Y%m%d) \
  --model-spec gpt-6.2-sol=codex:gpt-6.2-sol@medium \
  --models sonnet-5.6,opus-5.6,hydrogen,neon,gpt-6.2-sol \
  --reps 2
```

## Frozen Baselines

- `eval/baselines/2026-12-23/FLEET_SUMMARY.md`: 13-suite `buddy` specialist fleet × 4 frontier models (`claude-sonnet-5-6`, `claude-opus-5-6`, `gemini-4-hydrogen-high`, `gemini-4-neon-high`) × 3 arms (`without`, legacy `with`, `modern`, `n=3`; `0/312` friction cells).
- `eval/baselines/2026-12-26/buddy-heldout/README.md`: the 26 held-out cases of the 13 `buddy` suites × 2 models × 3 arms (`n=3`). No harm, and no gain shown: the models are near the ceiling without a skill (0.97). Read it beside the `value` scores of 2026-12-23, whose cases the shipped texts partly quote. The exception is `architecture-snow-lion`: 0.58 to 0.96 on `sonnet-5.6` alone, and 0.88 to 1.00 on `opus-5.6` in `buddy-heldout-opus/` (2 cases, `n=5`).
- `eval/baselines/2026-12-24/buddy-surfaces/FLEET_SUMMARY.md`: 3-suite `buddy` authoring & runtime command/protocol fleet (`buddy-create-template`, `buddy-consolidate`, `buddy-runtime-protocols`, `n=3`; `0/64` friction cells, `0.99–1.00` across all axes).
- `eval/baselines/2026-12-24/codescout-companion-and-legible/FLEET_SUMMARY.md`: 11-suite `codescout-companion` (10 skills) + `legible` (`explain`) fleet × 4 frontier models (`n=3`; `0/180` friction cells).
- `eval/baselines/2026-12-24/remaining-plugins/FLEET_SUMMARY.md`: 4-suite fleet covering `session-bridge` (`session-bridge-coordinating`), `sdd` (`sdd-flow`), `buddy-secondary-commands` (with `focus.md` & `legend.md` fixes), and `codescout-companion` `context-miner` + `dashboard` (`cc-context-miner`, `n=3`; `0/60` friction cells; repository total `0/616` friction cells across all 31 suites).
- `eval/baselines/2026-12-24/reconnaissance/FLEET_SUMMARY.md`: `cc-reconnaissance` (8 cases) and `cc-reconnaissance-seams` (44 cases) × 4 models × 3 arms (`n=3`; `with` is the 39 KB text, `modern` the 13 KB text). It replaces the 5-case `cc-reconnaissance` result in `codescout-companion-and-legible/`.
- `eval/baselines/2026-12-25/tracker-hygiene/cc-tracker-hygiene/SUMMARY.md`: `cc-tracker-hygiene` (12 cases, 2 held out) × 4 models × 3 arms (`n=3`; `with` is the text before the repair, `modern` the text after it; `0/48` friction cells for `modern`). It replaces the 4-case `cc-tracker-hygiene` result in `codescout-companion-and-legible/`.
- `eval/baselines/2026-12-28/tracker-hygiene/`: `cc-tracker-hygiene` × 4 models × 2 arms (`n=3`; `old` is the text before the change, `new` the text after it, each with `references/d11-promotion.md`). `cases/`: the 3 new cases, 0.00, 0.15 and 0.81 with `old`, 0.99, 1.00 and 1.00 with `new`; they were written by the author of the change and none is held out. Cases 06 and 08 ran again there: 0.92 and 0.98 with `new`, 0.96 and 1.00 with `old`. `regress/`: the 12 earlier cases on the text before its review, no change (0.96 to 1.00 in both arms). `headroom/`: all 15 cases on the text before and after 303 bytes moved out of `SKILL.md`; `new` holds `references/d7-entry-defects.md` too, which an agent must open by itself in a sweep. Case 06 (D7) 0.92 to 1.00; cases 08, 11 and 12 lose 0.02 to 0.04, in criteria on text that did not change or that `old` misses too.
- `eval/baselines/2026-12-26/session-bridge/session-bridge-coordinating/SUMMARY.md`: `session-bridge-coordinating` (9 cases, 5 held out) × 4 models × 3 arms (`n=5`; `old` is the text of session-bridge 0.10.0, `with` the text of commit `434c39ef`, which corrects its false claims). It replaces the 4-case `session-bridge-coordinating` result in `remaining-plugins/`, and an earlier run of the same day whose `old` was the 0.9.0 text (commit `fc1ffcf1`; 0.50 on case-03 and 0.00 on case-05, because that text taught another rule). Case-07 quotes the corrected `queued` result, which says not to send again, and every model now passes it without the skill (0.80 to 1.00 with the former result text).
- `eval/baselines/2026-12-24/routing/ROUTING_SUMMARY.md`: 24-case live frontmatter routing benchmark across 5 frontier models (`sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`, `gpt-6.2-sol`, `n=2`, `240` calls; `100.0%` overall accuracy, `0.0%` false-positive rate, `0` forbidden direct loads).

## Legacy OpenRouter harness

`eval/scripts/harness.py` (single-arm OpenRouter runner + `parse_judge_output`, covered by `tests/test_harness_parse.py`) and `eval/baselines/frozen/ml-training-takin@v*` are retained for backward compatibility.
