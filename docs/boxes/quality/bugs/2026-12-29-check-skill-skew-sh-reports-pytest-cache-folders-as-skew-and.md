---
kind: entry
status: fixed
title: check-skill-skew.sh reports .pytest_cache folders as skew and asks for a release
closed: 2026-12-29
created: 2026-12-29
entry_kind: bug
log:
- '2026-12-29 open created codescout:dae61ebc-0c81-40a8-a64a-c6b3c8db99f0'
- '2026-12-29 open -> fixed codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
severity: low
status_since: 2026-12-29
---

**What:** the `diff -rq` in `scripts/check-skill-skew.sh` excludes only `__pycache__` and `*.pyc`. `copy_plugin_tree` leaves out `.pytest_cache` too, so after a local pytest run in a skill's box scripts the script prints `SKEW ... .pytest_cache tree only` for every profile and "committed, not live: ./scripts/release.sh codescout-companion".

**Measured 2026-12-29:** seen right after the release of codescout-companion 1.31.0; the last lines of the output named only `.pytest_cache`.

**Fix idea:** use the exclude list of `scripts/lib-copy-plugin.sh` (`.pytest_cache`, `.mypy_cache`, `.venv`, `.codescout`, `.buddy`), and add a case to tests/test-check-skill-skew.sh.

## Closed

Fixed by a8870790: the script ignores the names that `copy_plugin_tree` excludes. `tests/test-check-skill-skew.sh` case 4 seeds its cache with that function, with one folder of each name in the tree.
