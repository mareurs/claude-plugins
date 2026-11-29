---
kind: entry
status: fixed
title: 'companion mod: memory is not pinned in the prompt tool list, so the first call SessionStart asks for needs a ToolSearch first'
closed: 2026-11-29
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
- '2026-11-29 open -> fixed codescout:eac98f85-e112-4de3-a572-c77c448636b6'
status_since: 2026-11-29
---

## Symptom

In a Claude Code session with the companion mod (profile `~/.claude-codemode`, companion 1.23.15 cache, 2026-11-29), the codescout tools `symbols`, `grep`, `read_file`, `run_command`, `edit_code`, `edit_file`, `create_file`, `tree` and `search_by_description` are in the prompt tool list. `memory` (and `workspace`) are deferred: the first `memory(action="list")` needed a `ToolSearch` call first, one extra turn.

`memory` is what the SessionStart hook tells the agent to call first ("Read relevant memories before exploring code"), and the bootstrap guide's Phase 0 opens with `memory(action="list")`. The tool the agent is told to call first is the one it must load before it can call it.

## Cause

`codescout-companion/hooks/register.ts`, const `PIN`, lists the codescout tools whose schema the mod places in the prompt list: `run_command, read_file, edit_file, create_file, grep, tree, symbols, edit_code`. `memory` is not in it. (`search_by_description` is in the list because the codescout server sets `anthropic/alwaysLoad` on it, `src/server.rs` `advertised_mcp_tools`.)

## Fix

Add `memory` to `PIN` and to the mod's test. Weigh `workspace` too: the SessionStart bootstrap asks for `workspace(action="activate")` as the first codescout action.

## Closed

Fixed in a41ab690: `memory` is in `PIN` (hooks/register.ts) and in `PINNED` of tests/companion-mod.test.ts; `claude plugin test` 66/66. `workspace` stays deferred: one call per session, and every pinned schema costs bytes on each request.
