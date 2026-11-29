---
kind: entry
status: fixed
title: Companion guard breaker stands down with the server up and lets native Write through
closed: 2026-11-29
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
- '2026-11-29 open -> fixed codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** The companion guard's circuit breaker ("codescout-companion stood its guard down for this call", after about 4 consecutive redirects with no answering codescout tool call) also lets a native Write through to paths the guard exists to protect, while the codescout server is up and the session has the tools.

**Seen:** 2026-11-29, Claude Code 2.1.332, profile ~/.claude-codemode, in a REPL script. After a probe mod answered or denied a few native Read, Write and Edit calls, the next native Write to a repository path created the file (twice, .x-outside2.txt and .x-outside3.txt), with only the note "stood its guard down" and no deny. The breaker counted calls that another mod had answered, so it fired with the server connected. A run_command and a read_file call re-armed it.

**Wanted:** a call that another hook answered or denied does not count toward the breaker, or the stand-down covers reads only; a Write outside the allowed folders stays denied unless the server is really gone. Test: five redirected native calls in a row, then a native Write to a repo path while a codescout tool answers within the window.

**Not verified:** the breaker source (the counter, what resets it); read codescout-companion/hooks for the text "stood its guard down" before changing it.

## Closed

Fixed in 99629f03: the mod sets TOOLS_LISTED from its tool list and the guard then never stands down. Tests: pre-tool.test.mjs (two cases), companion-mod.test.ts. Hosts that cannot list tools keep the stand-down.
