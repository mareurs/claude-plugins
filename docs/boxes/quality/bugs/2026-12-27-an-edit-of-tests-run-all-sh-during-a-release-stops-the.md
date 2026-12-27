---
kind: entry
status: fixed
title: An edit of tests/run-all.sh during a release stops the release with a syntax error
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

**Summary:** `scripts/release.sh` runs `tests/run-all.sh` from the main checkout for about six minutes. bash reads a script piece by piece, so an edit in place while it runs makes bash go on at a wrong byte.

**Evidence (2026-12-27):** the local release of codescout-companion 1.30.3 started at 15:55:46 and stopped at 16:02 with `./tests/run-all.sh: line 209: syntax error near unexpected token ';;'`. `bash -n` passes on the file. Another session rewrote the file in place at 15:59:45 (committed as `718979a9`), 127 bytes longer before the suite loop. Moved by 127 bytes, the read position after the loop falls on `de --experimental-strip-types "$f" ;;` in the new file, which gives this error. A small model script fails the same way when it is written in place, and runs to its end when the file is replaced by rename.

**Impact:** the release stops before the bump, so nothing wrong is released; the run is lost. The same window has a silent form: the suite tests files that other sessions change while it runs, so a green result can belong to no single commit.

**Fix, not done:** let `release.sh` run the suite in a detached worktree of the commit that it releases; this covers both forms. The small fix, the body of `run-all.sh` in `main() { ... }; main "$@"; exit`, covers only the syntax error.

## Closed

Fixed: the body of `tests/run-all.sh` stands in braces, so bash reads it whole before it runs (commit "an edit of run-all.sh by another session no longer breaks a run in progress"). `tests/test-run-all-nested-skip.sh` case 3 edits the runner in place during its run (red before the fix, with the same syntax error). The silent form (the suite tests files that other sessions change meanwhile) stays open as a residual.
