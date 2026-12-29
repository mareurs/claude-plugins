---
kind: entry
status: open
title: 'Operator decides: remove merged worktrees and branches, and the superseded migrating-trackers branch'
created: 2026-12-29
entry_kind: residual
log:
- '2026-12-29 open created codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
status_since: 2026-12-29
---

Measured 2026-12-29 with `git rev-list main..<branch>` and `git cherry`.

- Six linked worktrees are clean and their branch is fully in `main`: 1098 (Codex), effort-steering-s5, companion-mod-windows-sweep, hook-box-dir-20261124, statusline-light, wt-companion-mod.
- Three have a merged branch but uncommitted files, so they stay until the operator has seen them: 6dac (Codex), codex-stop-hook-timeout, ecc-codex-codescout.
- 21 of 30 local branches are fully in `main`; `experiments-win` and `fix/codex-test-isolation` are in it under other commits.
- `fix/migrating-trackers-read-records` (5 commits of 2026-11-29, not in `main`) is superseded: 7c2752b9 rewrote the same steps, and `apply` takes `closed` from the text or from git blame. A delete loses those commits.

Options: (a) remove the six clean worktrees and the merged branches; (b) also the superseded branch; (c) keep all.
Recommended: (a) and (b), with the last sha of each branch written into this entry first.
A yes starts: a new measurement (a peer may use one by then), then `git worktree remove` and `git branch -d` (`-D` only for the superseded one).
