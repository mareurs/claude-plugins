---
kind: entry
status: fixed
title: 'session-bridge: the mod''s pickTarget knows fewer target forms than the bridge, so a pid, a uds: path or <profile>:<name> is queued and wakes nobody'
closed: 2026-12-26
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
- '2026-12-26 open -> fixed codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: low
status_since: 2026-12-26
---

**Summary:** the bridge resolves a bare pid, a `uds:` path and `<profile>:<name>` or `<profile>:<id>` (`src/sessions.rs:309-345`); the Claude Code mod matches only a key, `<profile>:<id8>`, a session id, an id prefix or a name (`hooks/dm-core.ts`, `pickTarget`). For the other forms the mod lets the call through, and the bridge does not use the socket for a Claude Code caller (`src/tools.rs:355-357`), so the message is queued and an idle session does not wake.

**Evidence:** read in the code on 2026-12-26; not run live.

**Fix:** give `pickTarget` the same forms (it has the key, which holds the pid, and `uds`), with a test per form in `session-bridge/tests/dm.test.ts`.

## Closed

Fixed in 434c39ef, with tests (tests/store.rs, send.rs, opencode_send.rs, post_notice_discovery.rs, endpoints.rs, tests/dm.test.ts, test-session-bridge.mjs). The OpenCode paths ran against the fake service only: OpenCode is not installed here.
