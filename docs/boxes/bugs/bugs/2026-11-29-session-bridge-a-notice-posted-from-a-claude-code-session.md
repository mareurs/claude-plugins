---
kind: entry
status: fixed
title: 'session-bridge: a notice posted from a Claude Code session names the bridge process as sender (copilot:<pid>), not the session'
closed: 2026-11-29
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
- '2026-11-29 open -> fixed codescout:eac98f85-e112-4de3-a572-c77c448636b6'
status_since: 2026-11-29
---

**Observed (2026-11-29, profile codemode, session-bridge 0.4.5):** `post_notice(to=<own session id>)` from this Claude Code session was queued ("Posted notice 399 to claude-plugins-d2 (codemode:eac98f85)") and arrived as PostToolUse context with the header `Message to you from session copilot:1301772 (copilot:copilot-)` and the reply hint `post_notice(to="copilot-agent-host-1301772")`.

**Checked:** pid 1301772 is `/home/marius/.cargo/bin/session-bridge serve`, a child of pid 312267, the `claude` process of this very session (`list_sessions` shows the session as `codemode:312267`). So the sender is the bridge process, labelled with harness `copilot`, and the reply target would not reach the session.

**Expected:** the sender reads as the session (`codemode:312267`, or its name `claude-plugins-d2`).

**Not checked:** whether a notice from a different session shows its real sender, and whether posting to oneself is the special case.

**Repro:** in a Claude Code session, call `post_notice` with `to` set to that session's own id, then read the context of the next tool call.

## Closed

Fixed in 02d09ed4: a server started by Claude Code (CLAUDE_CODE_SESSION_ID set) no longer honours the Copilot caller marker, so the sender is the session name and the list_sessions row carries (you). Checked on screen: the receiver shows "Message from claude-plugins-d2".
