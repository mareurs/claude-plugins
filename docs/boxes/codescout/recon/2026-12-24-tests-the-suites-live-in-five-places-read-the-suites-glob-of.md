---
kind: entry
status: open
title: 'tests: the suites live in five places; read the SUITES glob of tests/run-all.sh before you say that no test covers a file'
created: 2026-12-24
entry_kind: lesson
log:
- '2026-12-24 open created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

**Rule:** Search every place that `SUITES` in `tests/run-all.sh` names (`tests/test-*.sh`, `harnesses/*/tests/`, `codescout-companion/hooks/` with `core/`, `codescout-companion/skills/*/`) and `buddy/tests/`. A search of the folder beside the file is not enough.

**Applies when:** you say that a hook, a skill script or a harness file has no test, or you add a seam to make one testable.

**Because:** [[2026-07-28-scout-searched-one-test-directory-and-concluded-no-tests]]
