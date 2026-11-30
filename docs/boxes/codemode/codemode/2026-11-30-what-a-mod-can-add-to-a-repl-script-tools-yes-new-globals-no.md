---
kind: entry
status: open
title: 'What a mod can add to a REPL script: tools yes, new globals no, changed helper results only through the native call beneath'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: Sonnet subagent report 2026-11-30 over the plugin-authoring types (claude-code.d.ts) and register.ts; one claim tested by me (search_by_description from a script); report in the session scratchpad (temporary)
status_since: 2026-11-30
topics:
- code-mode
- repl
- mods
- search-by-description
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

**What:**
- (a) New globals or helpers in a script's scope: not possible by any documented mechanism. The REPL input is only {code, description?, timeout?}; the VM persists across calls, so a script can define its own helpers. Untested idea: a tool.call hook matching tool REPL could prepend a prelude to the code with next({...e, code}).
- (b) New tools in tools.*: possible. $.tool.register(ToolSpec) yields mcp__<plugin>__<name> (easel's mcp__easel__chart is one, visible in tools.list()); serve it with on('tool.run') or tool.call; a tool.list hook can add entries, and a tool left out of the list is gone from scripts too. Unknown: the result shape a script gets from a hook-served tool.
- (c) The results of file(), edit(), write() and $: changeable only through the native call beneath (tool.call on repl_<uuid> ids, as register.ts does); the value must fit the tool's output schema, so values change and helper signatures do not.
- (d) Steering the first tool a script reaches: tool.describe can change a description (register.ts uses it; a Haiku test cited there picked ToolSearch 3/3 with advice and Bash 3/3 without). No ranking hook for searchTools was found; tool.list entries can carry searchHint and whenToUse, and whether the ranker reads them is unknown.

**search_by_description (formerly semantic_search):** the right home is the existing tools.mcp__codescout__search_by_description; a mod wrapper would be a second way to do one job. Called from a script it returns a parsed object ({results[{file_path,start_line,end_line,source,content}], total, truncated, truncated_hint, score_note, archived}), because its text is JSON. A script reaches it first with searchTools("semantic search by description of code").

**Why it matters:** "add to read/edit/file" means (b) tools or (c) native-call rewrites, never new globals. The cheapest improvement for scripts is the shape of the existing MCP results (structuredContent experiment), not new helpers.
