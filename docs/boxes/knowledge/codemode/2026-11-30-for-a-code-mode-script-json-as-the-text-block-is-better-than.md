---
kind: entry
status: open
title: 'For a Code Mode script, JSON as the text block is better than structuredContent: the text becomes an object, structuredContent a string that needs JSON.parse'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: probe MCP server scprobe (fact of 2026-11-30 on structuredContent) read against the structured-MCP experiment of the codescout branch feat/structured-tool-content, docs/research/2026-11-30-structured-mcp-code-mode.md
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

**What:** the two measurements fit together. In the probe, a tool whose only content is JSON text reached the script as a parsed object, while a tool with text plus structuredContent reached it as a string holding the JSON (the script must JSON.parse it). The codescout branch experiment (120 Haiku sessions, a synthetic project) reports the same: "the REPL received a string", and its structured arm had 7 script errors in Code Mode composition, all property accesses (`r.file_groups`, `entries.filter`) before parsing; Code Mode composition used 26.1% more input tokens with the flag on, Code Mode lookups 7.5% fewer.

**Reading:** structuredContent does not give a script an object. What gives a script an object today is a JSON text block, which is what the JSON-form codescout tools (run_command, errors, search_by_description) already send. So the gain a script wants (a parsed object from a list tool) needs the list tool to send JSON as its text, or the script to parse; structuredContent on top changes what the model reads (it replaces the text for the model) without removing the parse. That leaves two honest options for the prose tools: keep prose and accept parsing in the script, or send compact JSON text in Code Mode only (a caller kind the server cannot see today).

**Unverified:** this is an inference from two measurements, not a test of a codescout build; the tasks of the baseline facts (C, H, I, K) have not run on the flagged binary, which is not built in the worktree (/home/marius/.codex/worktrees/ccd9/codescout has no target directory).
