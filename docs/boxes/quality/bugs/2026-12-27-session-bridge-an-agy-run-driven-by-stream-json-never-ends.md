---
kind: entry
status: open
title: 'session-bridge: an agy run driven by stream-json never ends its turn, because it is asked to start agy-wait'
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

**Seen 2026-12-27, agy 1.6.1:** a driver that runs `agy --input-format stream-json --output-format stream-json` gets no `result` event for its first turn. The Stop hook of session-bridge asks the agent to start `session-bridge agy-wait <id>`, and the turn stays open while that command runs (over 118 s, until it was stopped). With `SESSION_BRIDGE_CHILD=1` the same run answers in 22 s.

**Cause, read in the code:** `headless()` in `session-bridge/mcp-server/src/agy_send.rs` knows print mode by `-p`, `--print` and `--prompt` only.

**Fix, not started:** count `--input-format` and `--output-format` too, with a case in the tests. It needs a release of session-bridge. Until then a driver sets `SESSION_BRIDGE_CHILD=1`.
