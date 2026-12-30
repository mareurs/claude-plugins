---
kind: entry
status: open
title: 'optin-and-matrix-keys: scouting skill docs and generate_report prevented stale prompt surfaces and mixed report averages'
created: 2026-12-30
entry_kind: win
log:
- '2026-12-30 open created codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
status_since: 2026-12-30
---

**What happened:** The two open `claude-plugins` bugs named `layout-fixture.test.sh`, `migrating-trackers.test.sh`, and `cmd_run`/`cmd_fleet` in `eval/scripts/matrix.py`. Scouting `git grep "derived.db" -- codescout-companion/` and `generate_report` (`eval/scripts/matrix.py:1368-1375`) uncovered two hidden seams:
1. `box-layout/references/execute.md:22,28` (pinned by `box-layout.test.sh:109`), `reconnaissance/references/migration.md:8`, and `transcripts-miner/SKILL.md:67` (pinned by `transcripts-miner.test.sh:16`) still claim `box new` prints `NOT DONE` / refuses until `.gitignore` holds a committed `/.codescout/derived.db*` line.
2. `generate_report` (`eval/scripts/matrix.py:1368-1375`) filters `grades.jsonl` and `runs.jsonl` only by `(arm, payload_sha256)`, so fixing only `done_run_keys` and `done_grade_keys` in `cmd_run` and `cmd_fleet` would append new prompt/rubric rows to the same `--run-dir` and then average old and new scores together in `SUMMARY.md`.

**What I did:** Included the skill docs and their test suites in the helper's declared file list so prompt surfaces update with the fixture expectations, and specified `generate_report` filtering (active `case_sha256`/`rubric_sha256` when `suite` is given; latest revision per `(arm, case_id)` when `suite` is `None`; legacy rows without hashes preserved when no hashed rows exist) in the dispatch brief.

**Worth keeping:** When a `codescout` CLI behavior changes a `claude-plugins` fixture expectation, grep the behavior across `codescout-companion/skills/` before locking the helper's `--files` list so agent-facing `SKILL.md`/`references/*.md` surfaces do not drift behind the tests.
