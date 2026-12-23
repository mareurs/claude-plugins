# Skill maintenance

Trigger-string scoring lives in `<codescout-repo>/docs/evals/reconnaissance-trigger.md`. Re-score before any future description change. **Behavioral eval** (do triggered scouts produce useful friction entries?) lives at `<codescout-repo>/docs/evals/reconnaissance-output.md` — 14 cases drawn from the R-N ledger's hits and misses, with the six MISS cases (`codescout:R-2`, `codescout:R-4`, `codescout:R-8`, `codescout:R-10`, `codescout:R-19`, `codescout:R-23`) as a hard regression gate. **Baseline RUN** — 2026-09-04, `--paired` n=3, 15 cases: power 1 · tautological 7 · no-effect 7, only C4 clears Δ≥0.5. **Ship gate NOT met** (C2/R-4 at −0.67; C5 has no scenario). Re-score before any change targeting scout *behavior*, measuring the **`--paired` rate delta, never a raw pass-count** (L-15).

Version history is tracked via git on this file; see `git log -- codescout-companion/skills/reconnaissance/SKILL.md`.
