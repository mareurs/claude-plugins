---
kind: entry
status: open
title: 'REPL file helpers: write and edit are denied by the companion guard, read is redirected and returns an envelope'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** In a REPL script (build 2.1.332, profile ~/.claude-codemode, 2026-11-29) every file helper is a native tool call under the codescout-companion tool.call guard. Measured from one script: write(), edit(), tools.Write and tools.Edit are all denied on every path tried (scratchpad, repo, profile dev-mods), the deny text naming create_file, edit_code and edit_file. Reads are redirected, not denied: tools.Read and file().text() run as codescout read_file ("[codescout-redirect] native Read ran as codescout read_file(...)"), so file().text() returns codescout's reply (an envelope or summary, 2865 chars for a larger cards.ts) and not the raw text of the file. A file that does not exist comes back as OK with {"ok": false, "error": "file not found"} rather than a throw.

**Why it matters:** the REPL contract is that read, write and edit give a script the file's bytes. Here a script must use tools.mcp__codescout__create_file / edit_file / read_file, and create_file refuses a path outside the project root and needs one @ack per new folder (box entry "writing a dev-mods file from a codescout session"). Until then a script writes through run_command and a heredoc.

**Not known / decide:** whether the guard should let REPL-originated calls (tool_use_id starts with repl_) through for paths that are not source files.
