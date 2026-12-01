---
kind: entry
status: open
title: a grep-class exit 1 (rg, no match) shows as a refused Bash call
created: 2026-12-01
entry_kind: bug
log:
- '2026-12-01 open created codescout:anonymous'
severity: low
status_since: 2026-12-01
---

**Summary:** a grep-class exit 1 (rg, no match) shows as a refused Bash call.

**Symptom:** A `$` command whose last command is rg with no match exits 1. The script's value is right (exit 1, note), but Poll lists it under refused: "Bash refused: Exit code 1". It reads as a denial.

**Evidence:** observed 2026-12-01 in a Code Mode script of a codescout session; the build was not recorded. Filed first as a friction in the codescout checkout (2026-12-01-code-mode-a-grep-class-exit-1-rg-no-match-shows-as-a-refused).

**Resume:** Treat exit 1 from rg/grep/find/diff as an outcome, not a refusal.
