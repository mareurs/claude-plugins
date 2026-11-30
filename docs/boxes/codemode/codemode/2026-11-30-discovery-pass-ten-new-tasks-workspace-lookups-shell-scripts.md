---
kind: entry
status: open
title: 'Discovery pass, ten new tasks: workspace lookups, shell scripts for structural questions, scripts that only print shapes'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: discovery 2026-11-30
status_since: 2026-11-30
topics:
- codemode
- tools
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

A discovery pass of ten new tasks (Haiku, one run each, only the csa tools) found four patterns that cost calls; two of them point at tool changes and two at a start hint.

**Setup.** Ten questions of the kind an agent gets, on claude-plugins (imports per file, environment variables read, unreferenced functions, tests that mention a string, signatures with more than two parameters, largest files, callers of one function, box entries and their titles, modules that import a library, classes with methods). The prompt named the csa server and no tool. No truth check was made: the answers read plausible, and this pass looks at cost and call sequences only. One run per task, so every figure is a lead, not a result.

**Cost per run (scripts, nested calls, input tokens).** D1 imports per file 11, 3, 269K. D2 environment variables 14, 7, 481K. D3 unreferenced functions 15, 11, 378K. D4 tests that mention a string 6, 3, 168K. D5 signatures 8, 6, 223K. D6 largest files 4, 2, 123K. D7 callers of one function 8, 6, 216K. D8 box titles 8, 7, 219K. D9 imports of a library 6, 4, 167K. D10 classes 6, 8, 183K.

**Patterns.**
1. **The tool list is looked up first.** 8 of 10 runs open with workspace(action="activate") on the project that is already active, and two (D2, D7) call searchTools for the tool names. A start hint can say the project is active and name the tools: no tool change.
2. **Structural questions go to a Python script in the shell.** D3 (unreferenced functions) wrote two scratch Python files and still ran a text search and references for its one candidate; D5 (parameters per function) wrote an ast script. Both questions are rows of a symbols answer: uses equal to 0 (the count of the whole-file tool) and the parameter list. A symbols row with uses and with parameters would answer both in one call.
3. **Many scripts for few calls.** D1 ran 11 scripts for 3 tool calls and D2 14 scripts for 7: the rest are scripts that print a shape or retry. Not analysed here; the next step is to read those scripts.
4. **The box CLI is not found.** D8 read three entries with Read and a find, though the box has a CLI that lists titles. A start hint that names `codescout box <name> list` is the candidate.

**Next.** Test patterns 2 and 4 with the tool or hint in place (D3, D5 with uses and parameters; D8 with the hint), n=3 on two models.
