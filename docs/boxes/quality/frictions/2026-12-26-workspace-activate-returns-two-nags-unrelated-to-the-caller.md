---
kind: entry
status: duplicate
title: workspace activate returns two nags unrelated to the caller's task (repo_name_unconfirmed, legacy embeddings index)
closed: 2026-12-29
created: 2026-12-26
entry_kind: friction
log:
- '2026-12-26 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-29 inbox -> duplicate codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
severity: med
status_since: 2026-12-29
---

Dogfood 2026-12-25. `workspace(action="activate")` answered with `repo_name_unconfirmed: Ask the user to confirm...` and `legacy index .codescout/embeddings/project.db: Run codescout migrate-memories`. Both are operator chores, shown to every agent on every activate. An agent mid-task either interrupts the operator for a chore or learns to ignore warnings in this output. Expected: shown once, or routed to a residual the operator sees; not in every activate.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-workspace-activate-returns-two-nags-unrelated-to-the-caller

## Closed

Half is gone: `.codescout/repo.toml` exists here, so `repo_name_unconfirmed` is not printed (checked live 2026-12-29). The legacy index line still comes at every activate; its text is in the codescout server, filed there as `quality/frictions/2026-12-29-every-workspace-activate-repeats-operator-chores-and-the`.
