---
kind: entry
status: superseded
title: release.sh stops with a false syntax error when a commit changes tests/run-all.sh while it runs
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:097928bc-cddd-4b86-94ea-4b1edcde9ae7'
- '2026-12-27 open -> superseded codescout:097928bc-cddd-4b86-94ea-4b1edcde9ae7'
severity: low
status_since: 2026-12-27
---

**Seen 2026-12-27:** `NO_PUSH=1 ./scripts/release.sh codescout-companion 1.30.3` in the main checkout ended after 6 minutes with `./tests/run-all.sh: line 209: syntax error near unexpected token ';;'`. The script was fine: `bash -n tests/run-all.sh` passed right after. Nothing was bumped or installed.

**Cause:** bash reads a script while it runs it. Commit 718979a9 (16:00:49) changed `tests/run-all.sh` in the same checkout during the run (15:55:46 to 16:02:03), so bash went on at an old offset in the new file. Inferred from the times and the clean `bash -n`; not reproduced on purpose.

**Wider:** the suites take about 6 minutes and read the live files of a checkout that other sessions commit to. A commit in between can also mix two states without an error: step 0.9 looks again only at README.md and the version files, so a release can hold content that its own tests did not see.

**Workaround used:** ask the other sessions to keep the main checkout still, then run the release again.

**Fix, not started:** remember HEAD before step 0 and stop at step 0.9 when it moved, with a message that names the new commits. Running the suites in a temporary worktree of that commit would remove the wait on other sessions.

## Closed

Second report of [[quality/bugs/2026-12-27-an-edit-of-tests-run-all-sh-during-a-release-stops-the]], which was filed first, reproduces the cause and names the same fix. Go on there.
