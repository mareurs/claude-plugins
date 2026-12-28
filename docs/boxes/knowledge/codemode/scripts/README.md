# bench kit: how to run it again

What it is: a set of scripts that measure agents (cost, turns, time, tool errors, correctness) on repeatable tasks. Read the entries of the codemode box before you trust a number; the lessons entry (search "lessons" in the box) says what went wrong before.

## Files

- bench.py: prepare, run, analyze, errors, cm-snippet. Header of the file has the usage.
- benchlib/tasks.py: tasks on the codescout checkout (S1, S2, E1, E2, W*, B*, U1, U2): scored against a truth set.
- benchlib/ftasks.py: fixture tasks F1-F7 (crate ledger) and H1-H7 (crate depot): scored by cargo test or a fixed rule.
- benchlib/fixture/{ledger,fixed,patch,hidden,depot,depot_fixed}: the crates, the reference fixes, the review change, the hidden tests.
- benchlib/sensors.py: reads a run (legacy json or a Code Mode subagent transcript) into one record.
- benchlib/cm_launch.js: the REPL script that starts the Code Mode arms as subagents.
- check_fixtures_ledger.py, check_fixtures_depot.py: prove every check fails on the start state and on a wrong fix, and passes on a reference fix. Run them after any change of a task or a fixture.
- tests/test_bench.py: unit tests of the kit.

## The recipe (about 15 minutes for 144 runs)

1. Prepare: python3 bench.py prepare --out DIR --tasks H1,H2 --nwork 3. Builds tasks.json, one pristine copy per fixture task and one work copy per run. Never run prepare twice on a DIR that holds results: it resets the work copies.
2. Legacy arms (L1 native tools, L2 with codescout MCP): start in the background with run_command run_in_background=true, then end the turn and wait for the wake message: python3 bench.py run --out DIR --arms L1,L2 --models haiku,sonnet --n 3 --jobs 8 --tasks ... Do not pass --config-dir of the codemode profile: claude -p hangs there with no request (bug filed 2026-11-30). The default profile works.
3. Code Mode arms (d with symbols tools, g without): from a REPL script of a session in manual permission mode (auto mode refuses to start subagents), run the code of benchlib/cm_launch.js with OUT, TASKS, ARMS, MODELS set. Waves of 16 (20 allowed at once). A script lives 10 minutes: give it 2 tasks (24 runs per task set of 2 arms x 2 models x n=3) at a time.
4. Score: python3 bench.py analyze --out DIR --scan (through run_command: it takes a minute). It writes sensors.jsonl and summary.md. --scan finds the subagents by their description "bench TAG task arm m-i".
5. Read the wrong runs (bench.py analyze prints them) before you believe a number. File the entry with codescout box knowledge/codemode add --title T --kind fact --text body FILE --attach DIR/summary.md.

## Add a task

- Fixture task: a function t_X in ftasks.py that returns _t(id, category, mode, prompt, check, crate=, fixed=, lenient=); mode edit gives the run Edit and Write, mode ro only reads. A check takes (work_dir, answer) and returns (ok, detail). Add the id to TASKS and a case to the matching check_fixtures_*.py. A hidden test goes in fixture/hidden and is copied into tests/ only at scoring time.
- Codescout task: a function in tasks.py with a truth set computed from the checkout.
- A new crate: its own folder in fixture/ (no dependencies, cargo offline), a NAME_fixed overlay for the planted bug, make_pristine(crate=...).
- Keep the strict check on the exact shape the prompt asked for, and a lenient check on content; report both. Write the lenient rule before the runs; if you change it after reading answers, say so in the entry.

## Limits of the machine

- A $ command with no timeout moves to the background after 120 s and runs on: `running.outputPath` names the file with its output.
- Codescout activating a workspace writes lines in its .gitignore and a .codescout/ directory: the kit counts diffs only over src and tests, and read-only tasks compare files with the pristine copy.
- Code Mode runs report no price (cost_usd is 0): price them from tokens and the list prices in the haiku-vs-sonnet-vs-opus entry.
