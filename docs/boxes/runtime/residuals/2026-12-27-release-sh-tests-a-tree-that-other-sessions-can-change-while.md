---
kind: entry
status: open
title: release.sh tests a tree that other sessions can change while the suite runs
created: 2026-12-27
entry_kind: residual
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
---

The suite of `scripts/release.sh` runs about six minutes in the main checkout. A commit or an edit of another session in that time is tested in part, so a green result can belong to no single commit. On 2026-12-27 three sessions had to agree by message to leave the checkout still.

**Fix, not done:** run the suite in a detached worktree of the commit that is released. **What stops it:** the suites need `node_modules` and other ignored files, and some read the real checkout; which ones is not measured. It changes the release flow, so it is a task of its own. The same holds for `release.sh` itself: bash reads it piece by piece.

**From:** bug [[2026-12-27-an-edit-of-tests-run-all-sh-during-a-release-stops-the]].
