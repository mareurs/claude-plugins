---
kind: entry
status: fixed
title: 'buddy in OpenCode: reconnaissance is lost at a compaction, and every tool call waits for the hook'
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-27
---

**Seen on OpenCode 2.6.7** (adapter last checked on 2.1.3). The host drops a loaded skill at a compaction, and buddy did not bring reconnaissance back, for two reasons: the skill tool names the skill in `id` now, and `record_skill` read `skill` or `name`, so nothing was recorded; and the text of SessionStart(compact) was sent for one turn only, body included. Also, every tool call waited for buddy's hook.

**Measured, 2026-12-27,** with a local fake model server that logs each request (`~/.cache/buddy-hooks-acc/harnesses/`; no real model, no cost):

| | before | after | without buddy |
|---|---|---|---|
| reconnaissance text in turns 1, 2, 3 after the compaction | 0, 0, 0 | 1, 1, 1 | 0, 0, 0 |
| end of a tool to the next model request, median of 10 | 171 and 217 ms (two runs) | 37 and 30 ms | 28 to 51 ms (four runs) |

**Fix:** the adapter maps `id` to `skill`; a skill that the user attaches is read from the prompt; the skill body stays for the later turns and the lines for one turn do not; the tool hook runs in the background, and a compaction waits for it.

## Closed

Fixed in 75bbf9c3. Tests in `harnesses/opencode/tests/test-buddy.mjs` (the real launcher case and the no-wait case); live numbers above.
