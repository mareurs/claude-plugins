---
kind: entry
status: inbox
title: workspace activate returns two nags unrelated to the caller's task (repo_name_unconfirmed, legacy embeddings index)
created: 2026-12-26
entry_kind: friction
log:
- '2026-12-26 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: med
status_since: 2026-12-26
---

Dogfood 2026-12-25. `workspace(action="activate")` answered with `repo_name_unconfirmed: Ask the user to confirm...` and `legacy index .codescout/embeddings/project.db: Run codescout migrate-memories`. Both are operator chores, shown to every agent on every activate. An agent mid-task either interrupts the operator for a chore or learns to ignore warnings in this output. Expected: shown once, or routed to a residual the operator sees; not in every activate.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-workspace-activate-returns-two-nags-unrelated-to-the-caller
