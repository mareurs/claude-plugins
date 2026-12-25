---
kind: entry
status: open
title: 'session-bridge: Codex cuts a large batch of notices, and the cursor moves past the messages it never showed'
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: medium
status_since: 2026-12-25
---

Reported by a subagent that read a Codex coordinator thread (rollout 01a2a8c7, 2026-12-24, lines 2059 and 3347): in two hook batches Codex truncated the hook output, and 3 addressed messages never entered the context. They exist only in `/tmp/hook_outputs/<thread>/*.txt`, which the thread did not open. One was a final "ready" report. The filing session confirmed only that the hook_outputs directory exists.

**Fix idea:** bound the bytes of one hook answer for Codex and move the direct cursor only past the notices that fit.
