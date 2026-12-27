---
kind: entry
status: done
title: release.sh tests a tree that other sessions can change while the suite runs
closed: 2026-12-27
created: 2026-12-27
entry_kind: residual
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> done codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
status_since: 2026-12-27
---

The suite of `scripts/release.sh` runs about six minutes in the main checkout. A commit or an edit of another session in that time is tested in part, so a green result can belong to no single commit. On 2026-12-27 three sessions had to agree by message to leave the checkout still.

**Fix, not done:** run the suite in a detached worktree of the commit that is released. **What stops it:** the suites need `node_modules` and other ignored files, and some read the real checkout; which ones is not measured. It changes the release flow, so it is a task of its own. The same holds for `release.sh` itself: bash reads it piece by piece.

**From:** bug [[2026-12-27-an-edit-of-tests-run-all-sh-during-a-release-stops-the]].

## Closed

Done in `19bcb135`, merged to `main` locally, not pushed.

`release.sh` runs `run-all.sh` and buddy's pytest in a detached worktree of HEAD (`scripts/lib-release-tests.sh`), a sibling folder `<repo>-release-tests-XXXXXX` that it removes at the end. Before the bump it refuses when README.md has an uncommitted edit, or when the released plugin's folder changed since the tested commit. A commit elsewhere does not stop it. Braces make bash read `release.sh` whole.

**What stopped it, now measured:** the only ignored files that the suites need are `codescout-companion/node_modules`, which `npm ci` fills. The whole suite with `CS_TEST_ALL=1` and 570 buddy tests passed through the new path on 2026-12-28 (13.5 min, load average about 60).

`tests/test-release-pinned-tests.sh`: 12 checks, 7 of them fail on the script before this change. No real release has used it yet. Not covered: `<plugin>/scripts/build.sh` (session-bridge) still builds in the main checkout, and a killed release (SIGKILL) leaves its test worktree.
