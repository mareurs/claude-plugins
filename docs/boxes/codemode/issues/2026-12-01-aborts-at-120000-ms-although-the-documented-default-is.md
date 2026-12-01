---
kind: entry
status: open
title: '`$` aborts at 120000 ms although the documented default is 600000 ms'
created: 2026-12-01
entry_kind: bug
log:
- '2026-12-01 open created codescout:anonymous'
severity: medium
status_since: 2026-12-01
---

**Summary:** `$` aborts at 120000 ms although the documented default is 600000 ms.

**Symptom:** A cargo test run through `$` with no timeout stopped at about 120 s.

**Evidence:** observed 2026-12-01 in a Code Mode script of a codescout session; the build was not recorded. Filed first as a friction in the codescout checkout (2026-12-01-code-mode-aborts-at-120000-ms-although-the-documented).

**Resume:** Honour the documented default, or document the real limit.
