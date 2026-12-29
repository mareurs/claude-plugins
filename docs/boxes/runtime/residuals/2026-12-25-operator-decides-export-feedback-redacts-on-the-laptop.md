---
kind: entry
status: open
title: 'Operator decides: export-feedback redacts on the laptop, because no profile holds codescout-companion-privacy-off'
created: 2026-12-25
entry_kind: residual
log:
- '2026-12-25 open created codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
status_since: 2026-12-25
---

The operator chose raw export on 2026-11-24 through `CS_PRIVACY=off`, which no code reads since a9ffe018. No profile of the laptop holds the marker file (2026-12-25). Done when the operator creates it (raw text) or accepts the redacted default.

**Promoted from:** scratch box of session f89fb351-d513-4860-a36f-08913d1233cd, entry 2026-12-25-operator-decides-export-feedback-redacts-on-the-laptop (moved by the root view of session 43a23936-25e7-4fd2-b484-f11544bf98da)

## Now

2026-12-29: on the desktop workstation four profiles (`~/.claude`, `-sdd`, `-kat`, `-stef`) hold the marker file since 2026-11-26, so an export there is raw. `-albert` and `-codemode` hold none. The question is open for the laptop only, and can be settled only there: `touch ~/.claude/codescout-companion-privacy-off` for raw text, or accept the redacted default.
