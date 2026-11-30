---
kind: entry
status: open
title: A Code Mode script gets an MCP tool's structuredContent, not its text, as a JSON string; an isError result throws McpToolError
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: probe MCP server scprobe called from a REPL script, build 2.1.332, profile ~/.claude-codemode, 2026-11-30
status_since: 2026-11-30
topics:
- code-mode
- repl
- mcp
- structured-content
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

**What:** A REPL script that calls an MCP tool gets, measured per result shape:
- text `PROSE` plus `structuredContent` `{marker:1,…}`, with or without `outputSchema`: the **string** `'{"marker":1,"nested":{"a":[1,2]}}'`. The text is not shown to the script; the structured value comes serialised, so the script must `JSON.parse` it.
- text that is valid JSON (`{"x":1}`), no structuredContent: a parsed **object**.
- prose text, no structuredContent: a **string** (codescout `grep`, `memory list`).
- `isError: true`: the call **throws** `McpToolError`; `message` is the text, and `detail` is the parsed JSON when the text is JSON.

**Checked by:** a 60-line stdio MCP server (scprobe, five tools, one shape each), added with `claude mcp add --scope local` to ~/.claude-codemode, called from one REPL script after /reload-plugins, then removed. Build 2.1.332.

**The model's direct call too:** measured the same day in ~/.claude (no Code Mode): `claude -p --model haiku --strict-mcp-config --mcp-config <scprobe> --allowedTools mcp__scprobe__probe_structured` answered in 8 s; the model's tool_result content was the string `{"marker":1,"nested":{"a":[1,2]}}` and the text `PROSE` never reached it (stream-json `tool_use_result` holds both `content` and `structuredContent`). So Claude Code shows structuredContent in place of the text block to the model as well as to a script: a tool that adds structuredContent changes what every model reads, not only scripts.

**Why it matters:** codescout's `Tool::call` already returns a JSON `Value` for every tool (src/tools/core/types.rs:1504), and none sets structuredContent today. Sending that value as structuredContent would give every script the same parseable shape; a codescout recoverable error is a success with `{ok:false,error,hint}` (src/server.rs:3346), so it reaches a script as an object and does not throw.

**Cost, measured 2026-11-30:** the same items of one call each, codescout's prose against the compact JSON (the form Claude Code shows for structuredContent), from the buffered `@tool_*` payload of an `OutputForm::Text` tool: grep, 5 file groups: 1961 B prose, 2200 B JSON (x1.12; one JSON group may hold an item the prose cut); symbols of register.ts, 25 top-level symbols with children: 2692 B, 6816 B (x2.53); tree of codescout-companion, 84 entries: 2544 B, 4631 B (x1.82). Bytes, not tokens; JSON's quotes and braces likely cost more tokens per byte. The default `OutputForm::Json` tools send pretty JSON today, and the compact form would be smaller (grep payload 39231 B pretty, 34876 B compact; symbols 26304 B, 15327 B).
