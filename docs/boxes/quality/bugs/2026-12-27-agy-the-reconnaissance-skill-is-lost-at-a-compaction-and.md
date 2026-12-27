---
kind: entry
status: fixed
title: 'agy: the reconnaissance skill is lost at a compaction and nothing brings it back'
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

**Seen:** agy drops a skill that the model opened when it compacts. buddy has no hooks in agy, so nothing brought reconnaissance back.

**Measured, 2026-12-27,** agy 1.6.1, one throwaway conversation each: the model quotes the headings of the skill before the compaction. Before the fix it answers NONE in both checks after it. With the fix it quotes them in both checks after the first compaction and in the one after the second.

**Fix:** the post-compact block of the companion ends with the text of the skill when the transcript holds a call that opened its installed file.

**Also covered since the follow-up:** the skill that the user starts with `/codescout-companion:reconnaissance`. agy expands it into the user row; it was lost too (NONE after the compaction), and with the follow-up the model quotes it.

## Closed

Fixed in a5e0df05; two tests in `harnesses/agy/tests/post-compact.test.mjs` and the live check above.
