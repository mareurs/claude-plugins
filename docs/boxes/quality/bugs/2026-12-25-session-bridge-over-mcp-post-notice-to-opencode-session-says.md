---
kind: entry
status: fixed
title: 'session-bridge: over MCP, post_notice(to=<OpenCode session>) says ''no live session matches'', never ''use send_message'''
closed: 2026-12-26
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
- '2026-12-26 open -> fixed codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: low
status_since: 2026-12-26
---

**Summary:** `tools::post_notice` refuses an OpenCode target with a hint that names the fix (`src/tools.rs:272-277`), but over MCP it never sees one: `server.rs::post_notice_sessions` returns `discover_sessions`, which holds Claude Code, Codex and agy only (`src/sessions.rs:198-205`), so `resolve_session` fails first. The agent sees a session in `list_sessions` and is then told that it does not exist.

**Evidence:** read in the code on 2026-12-26 (`server.rs:123-125`, `:351`); not run live, OpenCode is not installed here.

**Fix:** when an addressed target does not resolve and has the form of an OpenCode key or a `ses_` id, answer with the `send_message` hint; or route it there (residual "post_notice(to=<OpenCode>) is still refused").

## Closed

Fixed in 434c39ef, with tests (tests/store.rs, send.rs, opencode_send.rs, post_notice_discovery.rs, endpoints.rs, tests/dm.test.ts, test-session-bridge.mjs). The OpenCode paths ran against the fake service only: OpenCode is not installed here.
