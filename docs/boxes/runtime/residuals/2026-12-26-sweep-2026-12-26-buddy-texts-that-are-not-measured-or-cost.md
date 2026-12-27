---
kind: entry
status: done
title: 'Sweep 2026-12-26: buddy texts that are not measured or cost on every call (operator ranks)'
closed: 2026-12-27
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> done codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
---

**Left:** what the sweep found in `buddy/` and cannot settle by an edit. Counts are from local transcripts, with no control arm.

- `scripts/reload.py:226-335`: the whole reconnaissance skill body is sent at every compact (8,331 B in a throwaway run; 852 deliveries). No run shows a benefit; Claude Code re-attaches invoked skills itself. `INLINE_CAP = 12000` is above the about 10 KB at which Claude Code cuts a hook payload to a preview.
- `scripts/skill_ledger.py:255`: "skill `X` already loaded this session … do not re-invoke". 152 of 154 deliveries came after a compaction, and it arrives after the reload it advises against.
- `hooks/hooks.json`: PostToolUse has no matcher, so Node and then Python start on every tool call; the hook now feeds only the moods (about 259 ms a call, mean of 5, one host). `README.md:3, 15` say "zero recurring cost".
- Baseline of 2026-12-23, value axis no skill → legacy → shipped text: ml-training-takin 0.95 → 1.00 → 1.00 (the no-skill arm is at the ceiling), debugging-yeti 0.88 → 0.90 → 0.99, performance-lammergeier 0.85 → 0.97 → 0.99, docs-lotus-frog 0.46 → 0.78 → 0.73 (the shipped text is below the old one). No suite has a held-out case; the shipped texts of snow-lion, planning-crane and testing-snow-leopard quote their cases (bug 2026-12-25-buddy-fleet-baseline-2026-12-23-the-modern-skill-texts-quote).
- `skills/debugging-yeti/SKILL-dialogic.md` (11,022 B, tracked): an experiment variant that nothing loads.

**From:** the sweep of 2026-12-26 (scratch plan of session dccb64c1).

**Settled:** the hints and the `gates.md` section that endorsed them are deleted ([[2026-12-26-keep-only-the-hook-hints-that-report-state]]).

**Next:** the operator ranks.

## Closed

Settled on 2026-12-27 (merge 2745cf2d): the "already loaded, do not re-invoke" advice is deleted (`b62fb0eb`); `INLINE_CAP` is 9000, under the documented 10,000 characters (`64f4b169`); the README names the real costs (`4581e670`); `SKILL-dialogic.md` is deleted (`7555ef82`). Corrected here: reconnaissance is sent after a compaction only if the session had loaded it, and the PostToolUse hook also feeds the plan focus and the OpenCode ledger. The specialists stay as they are (operator, 2026-12-26). The two parts that touch a decision are questions in `runtime/runtime`: the reconnaissance body after a compaction, and the process on every tool call.
