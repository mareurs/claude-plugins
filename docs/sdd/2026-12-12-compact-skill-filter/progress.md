# SDD ledger — plan: /home/marius/work/claude/claude-plugins/docs/superpowers/plans/2026-12-12-compact-skill-filter.md
Pre-flight: Task 2 consumes decide/Decision from Task 1 (same names in both Interfaces blocks): no conflict.
Ruling: stay on main, no worktree — the mod lives outside the repo; the only repo edit is one docs line (spec Result) — repo rule says commit own docs at once — cost if wrong: one docs commit on main.
Task 1: Ruling: add an empty register.ts stub before the RED run — `claude plugin test` refuses a mod whose hooks.json names a missing module — cost if wrong: none, Task 2 replaces it.
Task 1: complete (commits 4f9e3dd..4f9e3dd, tests: claude plugin test /home/marius/.claude-kat/dev-mods/a67b9624-79ed-4039-a7ad-5cdbd4f454aa/compact-skill-filter → exit 0 — Ran 10 tests across 1 file. [0.08s] (log: task-1-tests.log))
Task 2: Ruling: clear the flag on session.load (fires on /clear, /resume, rewind, never on compact per its doc) and after a dropped text; arm it only for a main-loop compaction whose trigger is not precompute, and undo it when next() answers skip — kit cannot raise prompt.attachment, so arming is a pure function armsOnCompact tested here and the wiring is checked live in Task 3 — cost if wrong: superpowers text kept (flag missed) or dropped once at a startup after an unfinished compact.
Task 2: complete (commits 4f9e3dd..4f9e3dd, tests: claude plugin test /home/marius/.claude-kat/dev-mods/a67b9624-79ed-4039-a7ad-5cdbd4f454aa/compact-skill-filter → exit 0 — Ran 12 tests across 1 file. [0.08s] (log: task-2-tests.log))
Ruling: user keeps the using-superpowers text; the mod filters invoked_skills only, no flag (supersedes the flag-clear ruling).
Task 3: complete
