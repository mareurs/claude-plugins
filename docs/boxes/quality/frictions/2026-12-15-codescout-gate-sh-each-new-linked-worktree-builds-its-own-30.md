---
kind: entry
status: duplicate
title: 'codescout gate.sh: each new linked worktree builds its own 30 GB target slot, so two small fixes put /home at 91%'
closed: 2026-12-15
created: 2026-12-15
entry_kind: friction
log:
- '2026-12-15 inbox created codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
- '2026-12-15 inbox -> duplicate codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
status_since: 2026-12-15
---

**Belongs to the codescout repository** (`scripts/gate.sh`, pool `~/.cache/codescout-gate`). Filed here because the session worked in claude-plugins.

**What happened (2026-12-15):** Two one-file fixes in two new worktrees of the codescout checkout (`.worktrees/lenient-keys-handles`, `.worktrees/gc-once-a-day`) each ran `./scripts/gate.sh`. The first printed `pool total 40G`, the second `pool total 72G`. `du` of the pool afterwards: slot-0 34 GB, slot-1 28 GB, slot-2 4.6 GB. `/home` stood at 91% with 181 GB free. The gate worked and passed; the cost was the disk, and the output (`tree size 40G ... pool total 72G`) states it without saying that a new worktree grows the pool or how to free a slot.

**Cost:** about 30 GB of disk per worktree that runs the gate once. The first worktree was deleted afterwards and its slot is still counted in the pool.

**Fix:** have `gate.sh` name how a slot is freed when a worktree is removed (or free it on `git worktree remove`), and print the pool growth of the run in one line. Not checked: whether a slot is reused by a later worktree.

**Severity:** low.

## Closed

Fixed in codescout, merged into experiments as 86c8f5aee (branch fix/gate-disk-slot-size, commit 039f95870, deleted): a disk slot is built with the RAM-tier size settings and the disk pool keeps free space.
