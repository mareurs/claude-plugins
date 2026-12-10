---
kind: entry
status: open
title: Calls nested in a REPL script raise tool.call and ToolUse renders with repl_ ids
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** Measured with probe-toolrender (see the probe question entry), build 2.1.332, terminal surface, session claude-plugins, 2026-11-29. A codescout call made inside a REPL script raises BOTH a tool.call hook and ui.render ToolUse rows: tool = mcp__codescout__memory, tool_use_id = repl_<uuid> (the model's own calls are toolu_<id>), isExpanded true, surface terminal, with a render while running (running true) and again when done (running false).

**Consequence:** the gate of codescout-display (register.tsx:338, p.tool starts with mcp__codescout__, isExpanded true) is satisfied for nested calls. The cause of the missing cards is not that gate. The mod's own 166 unit tests pass (claude plugin test), and its installed copy 0.1.8 is the repo copy (diff of hooks/ identical, see attachment check).

**Still open:** whether the terminal draws the nested rows at all (the REPL row may hold them, or hide repl_* ids), and whether the display hook's tree is accepted for them. Needs a look at the screen, or a probe that returns a visible marker from a ui.render ToolUse hook for repl_* ids.

**Sample:** attached nested.jsonl, the log lines for the two nested codescout tools.
