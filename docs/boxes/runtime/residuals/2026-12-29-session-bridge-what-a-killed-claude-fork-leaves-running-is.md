---
kind: entry
status: open
title: 'session-bridge: what a killed Claude fork leaves running is not measured (kill_on_drop ends its own process only)'
created: 2026-12-29
entry_kind: residual
log:
- '2026-12-29 open created codescout:2d43e75a-5070-4d55-8c8a-b57c1efe586a'
status_since: 2026-12-29
---

**Open fact:** a Claude fork of an ask is ended by `kill_on_drop` or `child.kill()` (`session-bridge/mcp-server/src/ask.rs`): SIGKILL to the `claude` process only. A Codex fork is ended by its process group (`codex_process.rs`). Since 70199a60 a fork is killed more often: at a cancelled call and at the end of the server, not only at a timeout.

**Not measured:** whether the MCP servers and shell commands that the fork started end with it. A stdio MCP server normally ends when its stdin closes; a shell command that the fork runs may live on.

**What stops it:** the measure needs a real fork (a paid ask of a live session) that is killed while one of its tools runs, then a read of the process table. The fake fork of the tests starts no child.

**Next:** one ask of a session, cancelled while the fork runs a `sleep`; list the processes whose parent is gone. If any is left, start the Claude fork in a process group of its own and kill the group, as the Codex road does.

related: quality/bugs/2026-12-28-session-bridge-an-ask-that-is-dropped-before-its-fork-ends
