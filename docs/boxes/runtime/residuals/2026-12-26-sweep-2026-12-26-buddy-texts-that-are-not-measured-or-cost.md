---
kind: entry
status: open
title: 'Sweep 2026-12-26: buddy texts that are not measured or cost on every call (operator ranks)'
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-26
---

**Left:** what the sweep found in `buddy/` and cannot settle by an edit. Counts are from local transcripts, with no control arm.

- `data/gates.md:18`: "**Switch immediately to the suggested tool — never repeat the flagged call verbatim.**" This endorses every `[cs-hint]` in every summon payload. The hint eval of 2026-11-04 found wrong hints followed 12 of 25 and 16 of 25 once endorsed. The one run here (`buddy-runtime-protocols` case-04) has no wrong-hint arm.
- What agents did after a hint: structural-edit hint 954 deliveries, the next edit was `edit_file` again in 674 and `edit_code` in 179; native-Bash hint 259 deliveries, Bash again in 214; grep-for-concept hint 193 deliveries, `search_by_description` within 3 calls in 0. (The Opus proposal of 2026-12-25 already says: delete these three.)
- `scripts/reload.py:226-335`: the whole reconnaissance skill body is sent at every compact (8,331 B in a throwaway run; 852 deliveries). No run shows a benefit; Claude Code re-attaches invoked skills itself. `INLINE_CAP = 12000` is above the about 10 KB at which Claude Code cuts a hook payload to a preview.
- `scripts/skill_ledger.py:255`: "skill `X` already loaded this session … do not re-invoke". 152 of 154 deliveries came after a compaction, and it arrives after the reload it advises against.
- `hooks/hooks.json`: PostToolUse has no matcher, so Node and then Python start on every tool call (about 259 ms a call, mean of 5, one host). `README.md:3, 15` say "zero recurring cost".
- Baseline of 2026-12-23, value axis no skill → legacy → shipped text: ml-training-takin 0.95 → 1.00 → 1.00 (the no-skill arm is at the ceiling), debugging-yeti 0.88 → 0.90 → 0.99, performance-lammergeier 0.85 → 0.97 → 0.99, docs-lotus-frog 0.46 → 0.78 → 0.73 (the shipped text is below the old one). No suite has a held-out case; the shipped texts of snow-lion, planning-crane and testing-snow-leopard quote their cases (bug 2026-12-25-buddy-fleet-baseline-2026-12-23-the-modern-skill-texts-quote).
- `skills/debugging-yeti/SKILL-dialogic.md` (11,022 B, tracked): an experiment variant that nothing loads.

**From:** the sweep of 2026-12-26 (scratch plan of session dccb64c1).

**Next:** the operator ranks; the first two items change what an agent is told to do with a hint.
