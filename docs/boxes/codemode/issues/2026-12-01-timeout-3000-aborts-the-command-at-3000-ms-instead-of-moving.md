---
kind: entry
status: open
title: '`$.timeout(3000)` aborts the command at 3000 ms instead of moving it to the background'
created: 2026-12-01
entry_kind: bug
log:
- '2026-12-01 open created codescout:anonymous'
severity: medium
status_since: 2026-12-01
---

**Summary:** `$.timeout(3000)` aborts the command at 3000 ms instead of moving it to the background.

**Symptom:** The tool text says a command past its timeout moves to the background. The command was killed.

**Evidence:** observed 2026-12-01 in a Code Mode script of a codescout session; the build was not recorded. Filed first as a friction in the codescout checkout (2026-12-01-code-mode-timeout-3000-aborts-the-command-at-3000-ms-instead).

**Resume:** Background it as documented, or change the text.
