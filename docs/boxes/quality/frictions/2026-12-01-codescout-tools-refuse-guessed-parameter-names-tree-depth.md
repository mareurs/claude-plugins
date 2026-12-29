---
kind: entry
status: duplicate
title: 'codescout tools refuse guessed parameter names (tree depth, grep max_results, read_file file_path, workspace workspace): 13 of 120 Code Mode runs hit it, 10 of them Haiku'
tags:
- system
closed: 2026-12-29
created: 2026-12-01
entry_kind: friction
friction_kind: other
log:
- '2026-12-01 inbox created codescout:anonymous'
- '2026-12-29 inbox -> duplicate codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
severity: low
status_since: 2026-12-29
tool: tree
---

Found by the bench kit (first full run, 120 Code Mode subagent runs, 10 tasks, n=3, Haiku and Sonnet; entry bench-kit-first-full-run of the codemode box). 38 tool errors in 20 runs; 19 of the samples kept are 'Not sent: mcp__codescout__<tool> does not declare `<arg>`': tree.depth (9; the parameter is max_depth), grep.max_results (4; limit), workspace.workspace (4; the tool takes action, path, name, ...), read_file.file_path (2; path). 13 runs met at least one (Haiku 10, Sonnet 3). Each one costs a request and a script, and the agent usually retries with the right name.

The harness refuses before sending, so nothing is wrong on the server; the cost is the extra turn. Repository rule 6 (lenient: do what the agent meant, say in one line what you understood) points to accepting these aliases: depth for max_depth on tree, max_results and limit-like names on grep, file_path for path on read_file; and teaching the real name in the refusal (the harness text already lists the declared names).

Check: `bench.py errors --out <bench dir>` groups the errors; the summary and the tasks of the run are attached to the entry named above.

## Closed

The server understands `grep.max_results` and `read_file.file_path` now. `tree.depth` is still dropped with a note (checked live 2026-12-29); filed in codescout as `quality/frictions/2026-12-29-tree-does-not-take-depth-for-max-depth-the-call-runs-one`. The refusal before the send is the check of the Code Mode harness.
