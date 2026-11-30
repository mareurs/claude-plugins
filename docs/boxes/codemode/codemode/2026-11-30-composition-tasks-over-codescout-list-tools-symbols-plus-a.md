---
kind: entry
status: open
title: 'Composition tasks over codescout list tools: symbols plus a second lookup took 8 to 15 scripts, parsing prose; a shell loop through run_command took 2 to 6'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: 9 Haiku subagents in this Code Mode session, 3 composition tasks x 3 runs, 2026-11-30
status_since: 2026-11-30
topics:
- code-mode
- repl
- codescout
- composition
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

**What:** tasks that combine two lookups, codescout tools named in the task ("using the codescout tools from REPL scripts").
- H: top-level Function symbols of register.ts longer than 20 lines (symbols), then the lines that mention each name (a second lookup). Answers right in 3 of 3 (readViaShell 24 1, sweepAlive 25 1). Scripts 10, 8, 15 (distinct code 5, 4, 8); nested result bytes against what the model saw: 27.4/23.2 KB, 60.0/19.1, 54.4/14.3.
- I: files under hooks containing both "isRepl" and "callAcked" (two greps, intersect). Answers right in 3 of 3 (only register.ts). Scripts 6, 6, 8; grep called 6, 2 and 4 times; two runs had 2 refused calls each, all from `max_results`, an argument grep does not declare (the harness refuses it before sending).
- J: the .mjs files of hooks/core that are not tests, lines containing "export" in each, top 3. Answers right in 3 of 3 (lib-core.mjs 14, guard-rules.mjs 8, post-tool.mjs 7). Every run went through one `run_command` shell loop instead of tree plus grep; scripts 6, 4, 2.

**How the code handled the results:** H is where the prose of `symbols` cost: the three runs printed the result, probed `typeof`, `Object.keys`, `top.summary`, `top.output_id`, then split `summary` into lines and matched `/Function\s+(\S+)\s+L(\d+)(?:-(\d+))?/`, and counted mentions by reading the file with file() and a regex. Filtering in code (filter, map, split, regex, Set) appears in 4 of 8, 2 of 4 and 1 of 3 distinct scripts of H, and in 0 to 1 of 3–4 scripts of I and J.

**What it means:** this is the case the structuredContent experiment predicts for: a task that composes lookups and a list tool whose result is prose. H cost 8 to 15 scripts against 2 to 6 for J, where the agent skipped the list tools. A baseline now exists (this fact and the one on the symbols task); a flagged build can be compared on the same tasks (H, I and the earlier C). Note J: given the choice, a Haiku agent prefers one shell loop to composing list tools; a stable object would make the list tools competitive only if their calls are as cheap to write as the loop.
