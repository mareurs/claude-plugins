---
kind: entry
status: fixed
title: 'session-bridge: ask_session to an agy session always waits out its timeout, because the answer goes to the asker''s socket and never reaches the store'
closed: 2026-12-25
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
- '2026-12-25 open -> fixed codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: medium
status_since: 2026-12-25
---

**Measured 2026-12-25:** Claude Code asked an idle agy conversation with `ask_session(timeout_s=90)`. agy woke and called `post_notice(to=<asker>, title="Answer to ask fa1c2bf1")` within about 7 s; its tool result said "Sent to … by its messaging socket". The answer reached the asker as a peer message, but the `ask_session` call returned `pending` only after 90.3 s. The store holds the question (notice 307) and no answer (no notice 308).

**Cause:** `ask_agy` (`session-bridge/mcp-server/src/agy_ask.rs`) polls the store with `find_answer`. Since 96bcb040 (2026-12-17) `send_by_socket` (`src/tools.rs`) delivers a notice from agy to a Claude Code session by socket and returns before `post_notice_from` stores it. So the poll can never find the answer while the asker has a socket and is under the wake cap.

**Effect:** the asker is blocked for the whole timeout (default 120 s), and the answer lands in its inbox as a message of its own.

**Fix idea:** a notice whose title is an ask answer (`answer_title`) skips the socket and goes to the store while the ask still waits; after the ask gave up, the socket is right. Needs a test with an asker that has a socket.

## Closed

Fixed in fb3eb1d2: an ask marks itself as waiting, and an answer to a waiting ask is stored, not sent by the socket. Live 2026-12-25: the answer of an idle agy conversation came back as the result of ask_session after 9.5 s; before, the call returned pending after 90 s.
