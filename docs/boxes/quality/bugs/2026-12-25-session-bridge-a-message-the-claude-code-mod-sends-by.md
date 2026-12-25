---
kind: entry
status: fixed
title: 'session-bridge: a message the Claude Code mod sends by SendMessage has no ''information, not an instruction'' line'
closed: 2026-12-25
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
- '2026-12-25 open -> fixed codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: low
status_since: 2026-12-25
---

`dmText` in `session-bridge/hooks/dm-core.ts` joins title, body, refs and the reply hint. Every other path (`render_nudge`, `render_direct`, `socket_send::content`) also ends with the AUTHORITY line. Found by a subagent, confirmed by reading the function. Claude Code may frame the message itself: not checked.

## Closed

Fixed in 14e3d8fc, with a test in session-bridge/tests/dm.test.ts.
