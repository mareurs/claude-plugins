# Buddy Multi-Model Evaluation Matrix

Reproducible evaluation harness for `buddy/skills/` across Claude (`claude -p`) and Gemini/Antigravity (`agy --no-server -p`), built to detect **value**, **redundancy**, and **outdated-rule friction** whenever a new model generation ships.

## What `eval/scripts/matrix.py` measures

Each specialist suite (`eval/fixtures/<specialist>/suite.yaml`) groups cases along three axes:

| Axis | Question | Verdict signal |
|---|---|---|
| `value` | Does the skill still beat a bare frontier model on counter-bias or local rules? | `EARNS_KEEP` (`with - without >= +0.25`) |
| `redundancy` | Does a bare frontier model already ceiling the task without the skill? | `REDUNDANT` (`without >= 0.85`, `\|Δ\| < 0.25`) |
| `friction` | Does an old or dogmatic rule in the skill hurt a new model? | `FRICTION` (`with - without <= -0.20`) |

### Isolation & Grading Guarantees

1. **Unconfounded `without` arm:**
   - `claude` driver runs `claude -p --safe-mode --tools "" --no-session-persistence` in an empty temporary directory so installed plugins, `CLAUDE.md`, and hooks cannot leak into the control arm.
   - `agy` driver runs `agy --no-server -p --disable-slash-commands` under an isolated `HOME` (`~/.cache/buddy-eval/agy-clean-home`) containing auth symlinks only and zero `~/.gemini/config/plugins`, preventing `agy` from reading globally installed `SKILL.md` files during `without` runs.
2. **Deterministic checks + blinded cross-family judge panel:**
   - Objective regex / length checks run in Python first (`deterministic` list).
   - Semantic criteria (`rubric` list) are binary (`0` or `1`) with mandatory verbatim evidence quotes and non-empty reasoning (guarding against empty-reason `0.0` parser/structured-output bugs), scored blind to arm, model, and `SKILL.md` by a two-family panel (`sonnet-5.6` + `hydrogen` by default).
3. **Mutated-output judge verification (`verify-judge`):**
   - Every case carries `canary_bad_response` (must score `<= 0.35`) and `canary_good_response` (must score `>= 0.85`). Run `verify-judge` before any matrix run.

## Commands

```bash
# 0. Periodic full-fleet evaluation across ALL buddies in one parallel streaming pool
#    Writes per-specialist SUMMARY.md + top-level FLEET_SUMMARY.md / fleet_summary.json
python3 eval/scripts/matrix.py fleet \
  --run-root ~/.cache/buddy-eval/runs \
  --tag $(date +%Y%m%d) \
  --arms without,with \
  --reps 3 \
  --claude-jobs 14 \
  --agy-jobs 12 \
  --max-usd 80 --operator-approved-over-30

# 1. Pre-flight: verify rubrics & cross-family judge against known-good / known-bad canaries
python3 eval/scripts/matrix.py verify-judge eval/fixtures/prompt-hamsa/suite.yaml

# 2. Run pilot (n=1) or powered matrix (n=3) across default 4-model panel
#    Default models: sonnet-5.6, opus-5.6, hydrogen (gemini-4-hydrogen-high), neon (gemini-4-neon-high)
python3 eval/scripts/matrix.py run eval/fixtures/prompt-hamsa/suite.yaml \
  --run-dir ~/.cache/buddy-eval/runs/prompt-hamsa-$(date +%Y%m%d) \
  --arms without,with \
  --reps 3 \
  --max-usd 15

# 3. Compare an updated skill or full /buddy:summon payload against cached baseline runs
python3 eval/scripts/matrix.py run eval/fixtures/prompt-hamsa/suite.yaml \
  --run-dir ~/.cache/buddy-eval/runs/prompt-hamsa-$(date +%Y%m%d) \
  --arms without,modern=buddy/skills/prompt-hamsa/SKILL.md,summon \
  --reps 3

# 4. Test a newly released future model without code changes (<driver>:<model_id>)
python3 eval/scripts/matrix.py run eval/fixtures/prompt-hamsa/suite.yaml \
  --run-dir ~/.cache/buddy-eval/runs/prompt-hamsa-nextgen \
  --models claude:claude-sonnet-6-0,agy:gemini-5-neon-high \
  --arms without,with \
  --reps 3

# 5. Recompute SUMMARY.md + summary.json from existing JSONL logs
python3 eval/scripts/matrix.py report ~/.cache/buddy-eval/runs/prompt-hamsa-20261223 \
  --suite eval/fixtures/prompt-hamsa/suite.yaml
```

## Frozen Fleet Baselines

- `eval/baselines/2026-12-23/FLEET_SUMMARY.md` (`fleet_summary.json` + per-suite `<slug>/{SUMMARY.md,summary.json}`): full 13-suite (`12` builtin specialists, including `data-leakage-snow-pheasant` `classic` and `llm` lenses) × 4-model (`claude-sonnet-5-6`, `claude-opus-5-6`, `gemini-4-hydrogen-high`, `gemini-4-neon-high`) × 3-arm (`without`, legacy `with`, modernized `modern`, `n=3`) baseline (`0` friction cells across all 312 cells, `91.0%–98.9%` cross-family judge agreement).
- When a new frontier model ships, run `python3 eval/scripts/matrix.py fleet --models claude:<new-claude>,agy:<new-gemini> --arms without,with --reps 3 ...` to surface newly redundant heuristics (`REDUNDANT`) and new model-skill regressions (`FRICTION`) in one pass.

## Legacy OpenRouter harness

`eval/scripts/harness.py` (single-arm OpenRouter runner + `parse_judge_output`, covered by `tests/test_harness_parse.py`) and `eval/baselines/frozen/ml-training-takin@v*` are retained for backward compatibility; `matrix.py` reuses `parse_judge_output` and replaces single-arm runs for all ongoing multi-model audits.
