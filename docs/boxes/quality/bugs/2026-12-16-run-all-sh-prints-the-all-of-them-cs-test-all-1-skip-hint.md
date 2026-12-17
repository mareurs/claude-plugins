---
kind: entry
status: fixed
title: 'run-all.sh prints the ''All of them: CS_TEST_ALL=1'' skip hint when no suite was skipped'
closed: 2026-12-17
created: 2026-12-16
entry_kind: bug
log:
- '2026-12-16 open created codescout:6c9ebd17-73cd-4dd1-b30a-66ff51946c75'
- '2026-12-17 open -> fixed codescout:6c9ebd17-73cd-4dd1-b30a-66ff51946c75'
severity: low
status_since: 2026-12-17
---

**Summary:** `tests/run-all.sh` prints the skip hint after every run, also when no tier suite was skipped. An agent that reads it looks for skipped suites that do not exist (release of codescout-companion 1.27.3).

**Symptom:** `  All of them: CS_TEST_ALL=1 tests/run-all.sh   One suite: bash <path above>` with no `SKIPPED` line above it, in a run that had `CS_TEST_ALL=1` set.

**Reproduction:** `CS_TEST_ALL=1 ./tests/run-all.sh` at `a8a5ad8a`; read the lines above `All suites passed.`.

**Root cause:** `tests/run-all.sh:215` compares `"${TIER_COUNT[*]}"` with `"0 0 0 0"`, but `TIER_COUNT=(0 0)` at `tests/run-all.sh:54` has two elements, so the test is always true. Read from the source.

**Evidence:** the release run of 2026-12-16 printed the hint; a grep of the whole output found `SKIPPED, not passed` only inside the fixtures of `test-run-all-tier.sh`.

**Fix:** none yet. Derive the condition from the counts, not from a literal of fixed length.

**Tests added:** none. `tests/test-run-all-tier.sh` can assert that a run with no skip prints no hint.

**Resume:** change the condition at `tests/run-all.sh:215`, then add that assertion.

## Closed

Fixed in b29bcf42. The hint condition now follows a flag set in the loop that prints each skipped tier group. tests/test-run-all-tier.sh pins two cases that failed before the fix: a CS_TEST_ALL=1 run and a plain run in a tree with no tier suite. A plain run of the real tree still prints the hint, with two suites skipped.
