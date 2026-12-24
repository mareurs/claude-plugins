---
kind: entry
status: done
title: 'Probe: does a codescout call nested in a REPL script raise tool.call and a ToolUse render?'
closed: 2026-12-24
created: 2026-11-29
entry_kind: question
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
- '2026-12-24 open -> done codescout:c659121b-e67e-423d-8549-9ff0ae95ca91'
status_since: 2026-12-24
---

**What:** Does a codescout call made from inside a REPL script raise its own tool.call hook and its own ui.render ToolUse row (tool = mcp__codescout__*)? codescout-display only draws a row whose p.tool starts with mcp__codescout__ and is expanded, so if nested calls raise neither, the mod cannot work in Code Mode as written.

**Probe:** mod probe-toolrender (attached, hooks/register.ts) logs every tool.call and every ToolUse render to ~/.claude-codemode/probe-toolrender.jsonl. Written to ~/.claude-codemode/dev-mods/<session>/probe-toolrender/; validated with claude plugin validate on build 2.1.332. Not loaded yet when filed: loads at the end of the turn once the person turns session mods on.

**Settle it:** from a REPL script call mcp__codescout__memory, then read the log: a tool.call/render line with tool mcp__codescout__memory means nested calls render; only REPL lines means they do not.

**Result:** (to fill)

## Closed

Yes, both are raised. The operator closed it on 2026-12-24 (the operator's decision log, entry 2026-12-24-code-mode-probe-question-on-nested-codescout-calls-the).

- The measurement, with its log: [[2026-11-29-calls-nested-in-a-repl-script-raise-tool-call-and-tooluse]] (Claude Code 2.1.332).
- The missing cards came from the shape of a nested reply: [[2026-11-29-nested-p-output-shapes-measured-string-for-grep-and-doc]]. Fixed in 92a035e6, released in codescout-display 0.1.9, confirmed on screen: [[2026-11-29-fixed-display-mod-confirmed-on-screen-cards-of-nested-calls]].
