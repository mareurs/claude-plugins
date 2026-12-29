---
kind: entry
status: fixed
title: '/buddy:focus and /buddy:consolidate apply fail on Python 3.13: indented python3 -c code'
closed: 2026-12-29
created: 2026-12-29
entry_kind: bug
log:
- '2026-12-29 open created codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
- '2026-12-29 open -> fixed codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
severity: medium
status_since: 2026-12-29
---

The code blocks stand in a Markdown list, so the `-c` code was indented. Python 3.14 dedents it; 3.13 gives `IndentationError`. Found by the CI run of 2026-12-29 (GitHub Actions, linux, 3.13 and 3.12). No local run showed it: `buddy/.venv` holds no pytest, so the release gate uses the system Python, 3.14.

Fixed the same day; `test_python_c_code_starts_at_column_zero` reads every command for the pattern. All 650 buddy tests pass on 3.12 and 3.13.

## Closed

f36c773a; 650 buddy tests pass on Python 3.12 and 3.13
