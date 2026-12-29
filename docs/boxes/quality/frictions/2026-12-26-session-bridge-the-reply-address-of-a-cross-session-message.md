---
kind: entry
status: fixed-verified
title: 'session-bridge: the reply address of a cross-session message is a socket path that is dead after the sender restarts'
closed: 2026-12-29
created: 2026-12-26
entry_kind: friction
log:
- '2026-12-26 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-29 inbox -> fixing codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
- '2026-12-29 fixing -> fixed-verified codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
severity: med
status_since: 2026-12-29
---

**What happened (2026-12-25 to 26):** a message from session c341d7be arrived with `Reply: SendMessage(to="uds:/run/user/1000/cc-socks/1793538.sock")`. About 25 minutes later the reply failed: `ENOENT ... the peer process may have restarted, so this socket path is stale. Call ListAgents to get the current address.` `ListAgents` did not list the session at all (it runs under another profile). Only `list_sessions(all=true)` of session-bridge showed it, same session id, new socket `2946047.sock`. The operator noticed first that the peer "had not received a message yet".

**Cost:** one failed send, two `ListAgents` calls, one `ToolSearch`, one `list_sessions`, and the reply reached the peer about 20 minutes late.

**What would have named the fix:** a reply address that survives a restart (the session id or `<profile>:<name>`, which the bridge resolves), or an error that says "run list_sessions(all=true)" when the peer is in another profile.

**Worth keeping:** when a `uds:` reply address is dead and `ListAgents` does not show the peer, look it up with session-bridge `list_sessions(all=true)` by session id.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-session-bridge-the-reply-address-of-a-cross-session-message

## Now

2026-12-29: dee9b864 on local `main`, and the binary with it is installed on the Linux workstation (`build.sh`, 2026-12-29); a session that ran before keeps its old server until it reconnects. The hint also names the call `session-bridge send_message(target="<session id>", ...)` for when the socket is gone. Tests: `tests/dm.test.ts`, `mcp-server/tests/hook_live.rs`. Close as fixed-verified when a reply to a restarted sender was seen to arrive.

## Closed

Fixed by dee9b864: the hint also names the call with the session id. **Measured live 2026-12-29:** a Claude Code session ended and was resumed under the same id with a new pid; `send_message(target="<session id>")` reached it in the running turn, and the session printed the text word for word. A session that loaded the mod or the server before the fix shows the old hint until it reloads.
