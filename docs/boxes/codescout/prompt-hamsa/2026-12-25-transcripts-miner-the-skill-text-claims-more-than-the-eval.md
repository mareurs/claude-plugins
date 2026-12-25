---
kind: entry
status: open
title: 'transcripts-miner: the skill text claims more than the eval shows'
created: 2026-12-25
entry_kind: audit
log:
- '2026-12-25 open created codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
status_since: 2026-12-25
---

**Symptom:** a new skill, asked whether it helps against no skill.
**Prompt under audit:** `codescout-companion/skills/transcripts-miner/SKILL.md` (branch `transcripts-miner`)
**Read-as-stranger gap:** "a parser written from scratch gets this wrong" was a claim about the model with no trace behind it; the example script wrote `__pycache__` into a folder that git tracks.
**Recommended next move:** remove the claim, keep the measured fact (a sum over all lines gives 3 times the tokens); stop the bytecode in the example.
**Eval status:** present (n=12, Sonnet 5.6: 3 cases x 2 arms x 2 runs, number against the truth of the generator). `evals/` of the skill.
**Prediction:** with the skill at least 5 of 6 right and more than without it.
**Confidence:** high for correctness on small clean data; low for real data and for a second use.
**Outcome:** partial. 6 of 6 with, 6 of 6 without. Mean 11.8 calls and 0.25 USD with, 8.7 calls and 0.22 USD without; each run with the skill also made the box. Not measured: use of an existing box, real data size, whether the description loads the skill.
