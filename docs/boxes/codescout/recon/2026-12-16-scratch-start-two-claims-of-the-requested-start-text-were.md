---
kind: entry
status: done
title: 'scratch-start: two claims of the requested start text were checked at the binary before they shipped'
closed: 2026-12-24
created: 2026-12-16
entry_kind: win
log:
- '2026-12-16 open created codescout:probe-e2e'
- '2026-12-24 open -> done codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

**What happened:** The requested SessionStart text said a session can add its own collections to its scratch box, and listed lessons among what it holds. The binary refuses both: `codescout box new worklog scratch/mine` answers that the box name "scratch" is reserved, and `scratch add --kind lesson` answers NOT DONE. The same scout found that `scratch list --json` answers `entries: []` for a missing box and for a box whose entries are all closed; only `--all` tells them apart.

**What I did:** Probed each claim in a throwaway repository with its own `CODESCOUT_RESIDENT_ROOT`. The gate of `codescout-companion/hooks/scratch-pointer.mjs` now asks with `--all`. The wording went back to the operator.

**Worth keeping:** Run each command that an injected text promises before the text ships. Without it, sessions would call a refused command, and a resume with a closed box would have filed a second plan.

## Closed

Its rule is now this lesson, which every scout reads.

Evidence: [[2026-12-24-injected-text-run-each-command-and-claim-of-the-text-in-a]]
