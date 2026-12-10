---
kind: entry
status: open
title: 'A benchmark kit in the box: scripts/bench.py runs repeatable tasks on arms (Code Mode, legacy native, with or without symbols) and reads cost, requests, tool calls, bytes, time, errors and correctness from the transcripts'
created: 2026-12-01
entry_kind: fact
log:
- '2026-12-01 open created codescout:anonymous'
status_since: 2026-12-01
---

**What.** `docs/boxes/knowledge/codemode/scripts/bench.py` and `scripts/benchlib/` (tasks, sensors, a REPL launcher). The truth of every task is computed from the checkout at prepare time, so it follows the code. Tests: `python3 -m unittest discover -s scripts/tests` (no model needed).

**Use.**
1. `bench.py prepare --out DIR [--tasks S1,E1]` writes DIR/tasks.json: 10 tasks (small S1 to S3, complex E1 and E2, traps T1 to T3, batch B1 and B2), the prompt of each task for each arm, and the truth. The repository under test is $BENCH_REPO (default /home/marius/work/claude/codescout); the revision is recorded.
2. Legacy arms: `bench.py run --out DIR --arms L1,L2 --models haiku,sonnet --n 4 --jobs 8` starts `claude -p` from the main profile (or --config-dir) and saves each run; a rerun skips finished cells. L1 = native tools only; L2 = native calls to the codescout MCP server (config copied from the codemode profile).
3. Code Mode arms (d = default tools, g = no symbols tools): only a REPL script can start them. `bench.py cm-snippet` prints it; paste it into one script of a session whose permission mode lets code start subagents (not auto mode), set OUT, wait for the task notifications. It writes DIR/cm-map.json.
4. `bench.py analyze --out DIR [--cm DIR/cm-map.json]` writes DIR/sensors.jsonl (one record per run) and DIR/summary.md (one row per task, arm and model).

**Sensors per run.** Requests (distinct assistant messages), input tokens (fresh, cache read, cache write; the first request is the static prefix), output tokens, reported turns (claude -p), tool uses by name, calls nested in REPL scripts, bytes of tool results (the largest one too), tool errors, wall seconds, seconds spent waiting in tools, thinking seconds, API seconds and cost (claude -p), answer length, and the score: ok (answer set equals the truth), recall, precision, missing and extra lines.

**First smoke (Haiku, one run per cell, 32 runs: 16 legacy and 16 Code Mode).** Two defects of mine found at once, both in the truth, not in the agents: a function inside a string of a test module was counted (the agents were right with 13, my truth said 14), and a trap answer that begins with NONE and then explains was scored wrong (only the first line is read now). Code Mode output tokens were 5,000 to 10,000 per run against 10 to 60 for legacy, because the model writes scripts; that is a sensor to read with the input tokens.

**First full run.** 240 runs, 10 tasks, n=3: see the entry 'bench-kit-first-full-run'. Code Mode runs are found by `bench.py analyze --scan` from the subagent meta files (description `bench <dir name> <task> <arm> <m><i>`), so a stopped launcher script loses nothing; a script lives 10 minutes, so launch about 36 runs per script. Shell commands that run longer than about 2 minutes are cut by the companion mod when started with `$`: start long legacy batches with codescout `run_command(run_in_background=true)` and wait for the wake message.

**Pitfalls known.** Auto mode refuses every Agent call with tool access from a script. The harness allows 20 subagents at once. `claude -p` hangs in the codemode profile (bug in the bugs box), so the legacy arms use the main profile, whose first request is about 42K tokens: a part of any gap against Code Mode is the profile. A task whose truth depends on a tool's own definition (a function span) needs the definition in the prompt.

**To add a task.** Write t_<ID>() in benchlib/tasks.py returning id, category, prompt, truth (a set of normalized lines), norm (answer text to the same set) and exact; add it to TASKS; run the tests.
