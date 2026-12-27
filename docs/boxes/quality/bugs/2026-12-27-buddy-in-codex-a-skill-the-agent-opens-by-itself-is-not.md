---
kind: entry
status: fixed
title: 'buddy in Codex: a skill the agent opens by itself is not recorded, so it does not come back after a compaction'
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-27
---

**Seen:** Codex drops a loaded skill at a compaction, and buddy sends reconnaissance again only when its ledger holds it. The ledger read explicit mentions only. In 45 local rollouts 0 mention a skill and 5 open one by a tool call on its `SKILL.md` in the plugin cache, so the reload never fired in use.

**Measured, 2026-12-27,** Codex with a local fake model server and local compaction (`~/.cache/buddy-hooks-acc/harnesses/cx.py`): without buddy the text is gone in turns 1 and 2 after the compaction; with buddy and a mention it is there once, as before; with the fix and a skill opened by `cat` it is there once in both turns. A tool call waits 126 ms for the hook without `async` and 13 to 15 ms with it (14 ms without buddy).

**Fix:** a tool call that names `plugins/cache/<marketplace>/<plugin>/<version>/skills/<skill>/SKILL.md` counts as a load. It reaches an installed Codex with the next release of buddy, and Codex then asks for a review of the changed hook in `/hooks`.

**Not measured:** a compaction made by OpenAI's servers. Its result is an encrypted item, so whether it keeps some of the skill cannot be read.

## Closed

Fixed in 75bbf9c3; pinned by `test_codex_scan_records_a_skill_the_agent_opens_by_itself`. It reaches an installed Codex with the next release of buddy.
