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

**Not known:** what the model sees in a direct (non-Code-Mode) call of a tool that sends both text and structuredContent. A headless `claude -p` probe hung before its first request (see the bug of the same day), so this is untested. It decides whether codescout can add structuredContent without changing what a model outside Code Mode reads.

**Why it matters:** codescout's `Tool::call` already returns a JSON `Value` for every tool (src/tools/core/types.rs:1504), and none sets structuredContent today. Sending that value as structuredContent would give every script the same parseable shape; a codescout recoverable error is a success with `{ok:false,error,hint}` (src/server.rs:3346), so it reaches a script as an object and does not throw.
