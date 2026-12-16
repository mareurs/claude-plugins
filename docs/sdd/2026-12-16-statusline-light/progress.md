# SDD ledger — plan: /home/marius/work/claude/claude-plugins.worktrees/statusline-light/docs/superpowers/plans/2026-12-16-statusline-light.md
Pre-flight: no shared interfaces
Task 1: Ruling: run-all.sh shows test-background-wake-package.sh red in the worktree — a fresh worktree has no codescout-companion/node_modules (ws missing; 10 node suites failed). With a symlink to the main checkout only that suite stayed red, because require.resolve(ws) leaves the worktree root; no FAIL: line in the whole log; the suite is unrelated to the change — costs a missed regression only if the change touched the wake package (it did not)
Task 1: complete (commits e314826..50f3a7c, tests: bash -c 'bash tests/test-statusline-light.sh && bash tests/test-statusline-primary.sh && bash tests/test-statusline-cache.sh' → exit 0 —   ── statusline-cache: 11 passed, 0 failed (log: task-1-tests.log))
Task 2: complete (commits 50f3a7c..a3b0044, tests: bash tests/test-statusline-light.sh → exit 0 —   ── statusline-light: 13 passed, 0 failed (log: task-2-tests.log))
Final: fixed light mode wrote .git/index on every redraw (git status took index.lock) — test "light: the redraw leaves the git index alone" RED→GREEN, light suite 15/15
Final: fixed light mode dropped the stale-cache ~ marker — test "light: stale cache shows ~ before 5h and 7d" RED→GREEN, light suite 15/15
Final: minor (deferred): a newline inside model.display_name or the cwd shifts the readarray lines and blanks the row
Final: minor (deferred): light mode rounds the percent (34.6 → 35), the primary script truncates (→ 34); the plan asked for rounding
Final: minor (deferred): with jq missing the light row is empty (jq is a documented requirement of the script)
Final: Ruling: decimal-comma locale not run (de_DE/ro_RO not installed) — jq emits integers after round and bash arithmetic is integer-only, so the locale cannot reach a number — cost if wrong: a garbled percent in such a locale
Final: Ruling: colour bands 60/85 differ from the primary script's 50/70/90 — the spec fixes the code-status bands — cost if wrong: the same percent can have another colour in the two modes
