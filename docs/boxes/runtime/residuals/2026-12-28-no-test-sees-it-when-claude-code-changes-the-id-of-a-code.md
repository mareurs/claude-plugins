---
kind: entry
status: open
title: No test sees it when Claude Code changes the id of a Code Mode script's call
created: 2026-12-28
entry_kind: residual
log:
- '2026-12-28 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
status_since: 2026-12-28
---

The redirect knows a script's call only by its `tool_use_id` (`isRepl` in `hooks/register.ts`). Claude Code changed it from `repl_<uuid>` (2.1.352) to `toolu_cc_<hex>` (2.1.358) and every unit test stayed green while scripts could not write a file. The types of 2.1.358 name no other mark.

**Done when:** a check compares the real id of a build with the rule. Cheapest form: one headless run with `--settings '{"env":{"CLAUDE_CODE_EXPERIMENTAL_CODE_MODE":"1"}}'` and `--mcp-config` with the codescout server, about 0.2 USD, beside `scripts/record-hook-payloads.py`, which already reports an old recording.
**Owner:** a session in claude-plugins.
