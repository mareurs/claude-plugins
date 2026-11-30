---
kind: entry
status: open
title: A Code Mode task on symbols needed 6 to 14 scripts, probing the result shape, where grep, find and file counts needed 2 to 4
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: 12 Haiku subagents in this Code Mode session, 4 tasks x 3 runs, 2026-11-30, one checkout
status_since: 2026-11-30
topics:
- code-mode
- repl
- codescout
- symbols
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

**What:** Haiku subagents (tools REPL and Poll only) did four read-only tasks on this repository. Tasks A (count test files per top-level folder), B (rg for a string: file count and top 3), D (count entries by entry_kind in a box folder) went through nested native `Bash` (answered by the redirect through run_command) and `Read`: 2 to 4 scripts each, 2 to 3 for B, answers right in 11 of 12 runs (D's total was 36, 34, 36 against 34 top-level; the task said "all .md files in that folder" and the agents counted recursively in two runs). Task C (top-level Function symbols of register.ts longer than 20 lines) is the one that reached codescout list tools: `mcp__codescout__symbols` was called twice per run, and the runs took 14, 6 and 8 scripts; all three answers were right (readViaShell 24, sweepAlive 25; one run printed extra numbers).

**Where the scripts went in task C:** probing what `symbols` returns. Run 1: `JSON.stringify(outline)` with preview, then `Object.keys`, `top.symbols`, `top.output_id`, `top.summary`, `JSON.parse(top)` (failed), and last a regex on the prose lines (`/^  (\w+)\s+(\S+)\s+L(\d+)(?:-(\d+))?\s*$/gm`). Run 2: stringify, then splitting `summary` lines. Run 3: `kind`, `detail_level`, `limit` arguments, `read_file` on an `@tool_*` handle with `json_path`, then `out2.summary`. The returned shape was not predictable from the call: with a large file a buffered envelope ({output_id, summary, ...}), with a small one a string.

**Cost:** nested result bytes against the bytes the model saw (all direct results of the run, a rough figure): task C 57.7 KB / 23.3 KB, 42.8 / 8.6, 27.1 / 29.6; task D run 1 (36 nested Read calls in one script) 90.3 / 5.9 KB; tasks A and B 3 to 16 KB / 1 to 7 KB.

**Why it matters:** this is the prediction-2 case of the structuredContent experiment (knowledge/horizon in the codescout repository): a stable object would remove the shape probing, which cost 4 to 9 of the scripts of each C run. Only task C used a codescout list tool, so the sample for the other list tools (grep, tree, references) is empty; the agents chose `Bash`, `Read` and `rg` for those. Transcripts: ~/.claude-codemode/projects/-home-marius-work-claude-claude-plugins/4aeeff76-6307-4a32-9bea-c0cf4ee12151/subagents/ (agent ids in the session log).
