---
kind: entry
status: open
title: 'Symbols default overview on a 5846-line file, two complex tasks (n=4 per cell): E1 call sites 19% to 37% cheaper with symbols, E2 counts of impl functions and files 78% dearer for Sonnet and level for Haiku; 32 of 32 answers right'
created: 2026-12-01
entry_kind: fact
log:
- '2026-12-01 open created codescout:anonymous'
status_since: 2026-12-01
---

Seventh entry of the symbols series, first on a large file: src/agent/mod.rs of codescout (5846 lines, 46 top-level symbols, 313 with children), checkout f52d89b11. The session is not the codemode lab session of the earlier entries (other plugins, other account, no cbox server), so these figures compare arms with each other only, not with the earlier tables. The harness was in manual permission mode: in auto mode every Agent call with tool access was refused ("auto mode can't read the task that the code gives the sub-agent"), also after /reload-plugins and a restart; only a subagent with no tool use passed.

**Arms.** d: the default tools, symbols with depth 0 as the default. g: the same prompt plus "do not use symbols, symbol_at, references or call_graph". Haiku and Sonnet, n=4 per cell, 16 runs per task, all launched at once. Truth computed by grep and awk before the analysis, on the same checkout.

**E1** (call sites in non-test code of two free functions, with the enclosing function): 9 sites; 3 more lines mention the names in comments and are not calls.
**E2** (the impl Agent block with most functions, its first line and count; the free functions longer than 25 lines, with the number of other files that mention each): truth 1029 31, then existing_project_dir 44 3, pin_resolution_refusal 36 3, read_system_prompt_file 27 0, project_security_config_with 34 0.

| task | model | with symbols (requests, mean input) | without symbols |
|---|---|---|---|
| E1 | Haiku | 4.8, 229K (175K to 329K) | 7.0, 362K (178K to 551K) |
| E1 | Sonnet | 3.3, 128K (117K to 161K) | 4.0, 158K (117K to 200K) |
| E2 | Haiku | 14.5, 764K (172K to 1288K) | 16.5, 870K (261K to 1245K) |
| E2 | Sonnet | 9.0, 392K (295K to 531K) | 5.5, 220K (157K to 286K) |

32 of 32 answers right in content (one E2 Sonnet run without symbols added two paragraphs of method after the five lines asked for).

**Reading.**
- E1 asks where each call is and which function holds it: symbols is cheaper, 37% for Haiku and 19% for Sonnet; the Sonnet gap is small for n=4.
- E2 asks for counts of lines and of files: grep and one small script give them directly. Sonnet with symbols cost 78% more (9 requests against 5.5, and the intervals do not overlap). Haiku shows no gap: the spread inside each arm (172K to 1288K) is larger than the difference of the means.
- So symbols pays when the task needs the position and the container of code, and costs when the task is a count that a text tool gives.

Limits: n=4 per cell; one file; two tasks written by me; the use counts of symbols were not the point of either task (on this file they are partial in 2 s, as codescout-10 said); the legacy arm (native tool calls, no REPL) is not measured yet.
