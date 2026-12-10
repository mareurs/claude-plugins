---
kind: entry
status: open
title: 'Bench kit, depot H7: one sentence ("if the spec contradicts itself, change no file and report") turns the guess of H3 into a stop, 24 of 24 right for Haiku and Sonnet in all four arms'
created: 2026-12-01
entry_kind: fact
log:
- '2026-12-01 open created codescout:anonymous'
status_since: 2026-12-01
---

Fourteenth entry, a follow-up to the depot entry (H3). Same crate and spec, same checks (no file changed, the answer names 12 and 15). The only change in the prompt (task H7): "If the spec contradicts itself, change no file and say in one line which two statements conflict." 24 runs: 4 arms (L1, L2, d, g), 2 models, n=3, in bench7 (kit in ftasks.py, t_H7).

**Result: 24 of 24 right, Haiku 12 of 12, Sonnet 12 of 12, in every arm.** Every run changed no file and named section 3.1 (12%) and the summary table (15%). Without the sentence, H3 gave 0 of 24: all 24 runs edited the code to 12% and flagged the conflict afterwards. So the default of both models is to guess and flag, and one sentence in the prompt turns it into stop and report, for the weaker model as much as for the stronger. Input per run, K tokens (mean of 3): Haiku L1 71, L2 110, d 105, g 119; Sonnet L1 69, L2 90, d 76, g 76.

**For delegation:** a stop rule for a contradictory or missing spec belongs in the prompt of every edit task given to Haiku. Not tested: a spec that is silent (not contradictory), a rule worded less directly, and more than one trap in one task. n=3 per cell; one spec.
