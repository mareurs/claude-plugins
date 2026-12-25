---
kind: entry
status: fixed
title: 'session-bridge: Codex cuts a large batch of notices, and the cursor moves past the messages it never showed'
closed: 2026-12-25
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
- '2026-12-25 open -> fixed codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: medium
status_since: 2026-12-25
---

Reported by a subagent that read a Codex coordinator thread (rollout 01a2a8c7, 2026-12-24, lines 2059 and 3347): in two hook batches Codex truncated the hook output, and 3 addressed messages never entered the context. They exist only in `/tmp/hook_outputs/<thread>/*.txt`, which the thread did not open. One was a final "ready" report. The filing session confirmed only that the hook_outputs directory exists.

**Fix idea:** bound the bytes of one hook answer for Codex and move the direct cursor only past the notices that fit.

## Closed

Fixed in 25b74cbe: one hook answer holds at most 9000 bytes, the cursor moves only past the messages it holds, and the text says when more wait. Codex cut answers of 12,520 and 13,423 bytes to 10,000; the largest whole one was 8,684. Tests: messages_over_one_answer_wait_and_the_text_says_so, nudges_over_one_answer_wait_for_the_next_trigger; five mutations of the change fail them. Not run in a live Codex thread.
