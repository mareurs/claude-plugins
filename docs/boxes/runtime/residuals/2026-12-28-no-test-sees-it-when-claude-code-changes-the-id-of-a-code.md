---
kind: entry
status: done
title: No test sees it when Claude Code changes the id of a Code Mode script's call
closed: 2026-12-29
created: 2026-12-28
entry_kind: residual
log:
- '2026-12-28 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-29 open -> done codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

The redirect knows a script's call only by its `tool_use_id` (`isRepl` in `hooks/register.ts`). Claude Code changed it from `repl_<uuid>` (2.1.352) to `toolu_cc_<hex>` (2.1.358) and every unit test stayed green while scripts could not write a file. The types of 2.1.358 name no other mark.

**Done when:** a check compares the real id of a build with the rule. Cheapest form: one headless run with `--settings '{"env":{"CLAUDE_CODE_EXPERIMENTAL_CODE_MODE":"1"}}'` and `--mcp-config` with the codescout server, about 0.2 USD, beside `scripts/record-hook-payloads.py`, which already reports an old recording.
**Owner:** a session in claude-plugins.

## Closed

Done in bdfcce49. `scripts/record-hook-payloads.py` runs a small Code Mode session first (0.004 USD) and records the Read of its script with the real prefix of the id; `mod-input.test.mjs` holds the recording against `isScriptCall`. A mutation of the rule makes the test fail. `--check` in `tests/run-all.sh` reports recordings of an old version after 14 days. Code Mode is off when `ANTHROPIC_BASE_URL` is set, so the run needs a profile that is logged in to Claude itself.
