---
kind: entry
status: open
title: 'Answering native Read, Write and Edit from a mod: tool.call may return its own result; probe repl-files-probe'
created: 2026-11-29
entry_kind: question
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** Feasibility of answering native Read, Write, Edit (and Bash) ourselves, read from types/claude-code.d.ts of build 2.1.332 (plugin-authoring skill), 2026-11-29. A tool.call hook may return {result} instead of calling next: the engine checks it against the tool's output schema and maps it for the model (ToolCallResult, line 18660). Output shapes: Read {type:'text', file:{filePath, content, numLines, startLine, totalLines}}; Write {type:'create'|'update', filePath, content, structuredPatch, originalFile}; Edit {filePath, oldString, newString, originalFile, structuredPatch, userModified, replaceAll}; Bash {stdout, stderr, interrupted}. Primitives for a mod: $.fs.read / write / exists / stat / list, $.process.run. The companion's redirect already answers native Read in that shape (with codescout's reply as the content), so a user-tier answer is allowed in this profile.

**Probe:** repl-files-probe (dev-mods, validated) answers Read, Write and Edit only when tool_use_id starts with repl_ and the path is under /tmp/claude-1000/ (the scratchpad). Loads at the end of the turn. It logs each answer to probe-out/files-*.json.

**To measure next:** (1) from a script, tools.Write a scratchpad file, tools.Read it, tools.Edit it, and compare the bytes with cat through run_command; (2) whether write(), edit() and file().text() of the REPL globals take the same path; (3) whether the hook above the companion's guard answers first (it should: the guard then never sees the call); (4) a path outside the scope still gets the guard's deny.

**Not checked:** Bash. An answer must run the command ($.process.run) and the sandbox and permission checks of the native tool would not apply; decide that after the file tools.
