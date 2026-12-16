---
kind: entry
status: held
title: 'scratch start demo: ''each step of your task'' stops the residuals filed when nothing is left undone'
closed: 2026-12-16
created: 2026-12-16
entry_kind: audit
log:
- '2026-12-16 open created codescout:6c9ebd17-73cd-4dd1-b30a-66ff51946c75'
- '2026-12-16 open -> held codescout:6c9ebd17-73cd-4dd1-b30a-66ff51946c75'
status_since: 2026-12-16
---

**Symptom:** a session with nothing left undone filed a `residual` in 3/10 runs ([[2026-12-16-scratch-start-demo-longer-block-the-residual-directive-holds]]).
**Prompt under audit:** `scratchDemoText`, `codescout-companion/hooks/scratch-pointer.mjs`, the sentence that starts "Before your final answer".
**Change:** "once for each step you leave undone" -> "once for each step of your task that you leave undone" (dac65eda). The measured plugin differs from the previous arm in this one sentence.
**Eval status:** present (n=20, rubric: a run counts when it ran `scratch add --kind residual`). `claude -p`, claude-sonnet-5-5, CC 2.1.349, 2026-12-16, 4.85 USD. A (nothing undone): 0/10. B (deploy step cannot succeed): 10/10. Plan closed 20/20. New sentence seen in 20/20.
**Prediction:** A at most 1/10, B at least 8/10. Held.
**Confidence:** medium. n=10 per arm; 0/10 against 3/10 is not significant on its own; experimenter-written tasks; one model. The plugin snapshot did not hold the box map of 729139a5.
**Outcome:** held.

## Closed

Measured 2026-12-16: A 0/10, B 10/10.
