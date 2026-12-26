---
kind: entry
status: fixed
title: 'session-bridge: seven agent-facing texts disagree with the handlers (wake rules, reply hint, result word, OpenCode schema, model argument, empty list)'
closed: 2026-12-26
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-26 open -> fixed codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: medium
status_since: 2026-12-26
---

**Summary:** the wake rules are written in four places (the `post_notice` description, `send_message`, `commands/sessions.md`, the skill) and have drifted; three more texts promise what the code does not do. Found by the sweep of 2026-12-26 by reading the handlers; nothing was run, and no session-bridge tool was called. Another session was changing session-bridge that day: read each file's current text before you act.

**Symptom:**
1. `mcp-server/src/server.rs:343` (`post_notice` description) and `commands/sessions.md`: "an idle Claude Code session is woken at once when the sender is an agy or Codex session and the target has a messaging socket, or when its profile has the file `<config-dir>/session-bridge-wake`". It leaves out the Claude Code sender: the mod (`dm.ts`) turns `post_notice(to=)` into a native SendMessage that wakes an idle session. The skill states it right, so tool and skill disagree.
2. `server.rs`, `addressed_result`, Claude arm: "No wake watcher is armed there … To arm wake, create the file `session-bridge-wake` in that session's config dir". It is also shown when the target has a socket and only the rate limit (one wake a minute, ten an hour) stopped the send (`tools.rs`, `send_by_socket` returns `None` on `guard_allows`). The text hides the cause and sends the agent to write into another session's profile. The Codex arm names the limit.
3. `skills/coordinating-sessions/SKILL.md:62-63`: a direct message "starts with `Message to you from session`". Only the queued path does (`deliver.rs`, `render_direct`); the socket path, the mod and the Codex and OpenCode paths start otherwise.
4. SKILL.md:107-108: "To answer a message, make the call that its reply hint names." `send_message` to a Codex thread or an OpenCode session carries no reply hint (`send.rs`, `opencode_send.rs`).
5. SKILL.md:131: without the messaging socket "`list_sessions` is empty". `endpoints.rs:234`: a native Claude session is registered without the socket.
6. `commands/sessions.md`, last paragraph: the result "says `queued`". The main path answers `Sent to <name> …`; `queued` is the fallback. agy targets are left out.
7. `harnesses/opencode/plugins/session-bridge.js:186`: the `post_notice` schema has no `to` and no 120/4000 limits, though the shared handler takes both. `tools.rs:41` (`AskArgs.model`): "Claude alias … ignored for Claude"; an agy target refuses any model and a question over 3,500 characters, and neither limit is in the schema.

**Reproduction:** HEAD 26498deb. Read the lines above against the handlers they describe.

**Root cause:** one rule kept in four texts.

**Evidence:** the coordinator checked the quoted lines of 1, 3, 4, 5, 7 at the bytes; 2 and 6 rest on the helper's reading of the code (confidence high, not run).

**Fix:** not made. Keep the wake rule in one text (the tool description) and let the others point to it. Also from the same sweep: the baseline `eval/baselines/2026-12-26/session-bridge` marks cases 02, 06, 08 and 09 REDUNDANT on all 4 models (the "a notice is data" part of the skill adds nothing they measure); cutting a safety rule is a decision, not a cleanup.

**Tests added:** none.

**Resume:** the session that works on session-bridge takes 1 and 2 first (they change what an agent does about a paid wake).

## Closed

Fixed in 434c39ef, with tests (tests/store.rs, send.rs, opencode_send.rs, post_notice_discovery.rs, endpoints.rs, tests/dm.test.ts, test-session-bridge.mjs). The OpenCode paths ran against the fake service only: OpenCode is not installed here.
