---
kind: entry
status: fixed
title: Recon bootstrap release tests omit the derived-index opt-in
closed: 2026-11-27
created: 2026-11-27
entry_kind: bug
log:
- '2026-11-27 open created codescout:anonymous'
- '2026-11-27 open -> fixed codescout:8be1f019-5144-4ade-800f-60c84abd9d46'
status_since: 2026-11-27
---

**Summary:** Plugin release preflight fails when `test-recon-bootstrap.sh` runs against a Codescout server that requires the derived-index opt-in for `doc` writes.

**Symptom:** The server returns ``this checkout has not opted in to the derived index, and `doc` writes go to its files and its derived index; commit the line `/.codescout/derived.db*` in `.gitignore`, then repeat the call``.

**Reproduction:** At plugin commit `d9ae1128f047d8082bd2dd348e81591c52b67e29`, put a derived-index Codescout build on `PATH` and run `./tests/test-recon-bootstrap.sh`. The first full release preflight reported `Failed suites: test-recon-bootstrap.sh`.

**Root cause:** `tests/recon_bootstrap_test.py:121` initializes a temporary Git repo and starts the MCP server without committing a `.gitignore` that opts in to the derived index. The comparable fixture in `tests/lib/skill_call_legality.py:72` writes and commits the rule.

**Evidence:** The release preflight ran 12 recon tests. Five failed on the same server refusal. The previously pinned acceptance build passed all 12 with the same fixture and passed the full local plugin release preflight.

**Fix:** Commit the derived-index ignore rule during scratch repo setup. The local release used the pinned acceptance build for preflight.

**Tests added:** None in this entry. The existing recon suite exercises the blocked writes.

**Resume:** Update the fixture and run `./tests/test-recon-bootstrap.sh` with the current derived-index server on `PATH`.

## Closed

Fixed in claude-plugins 7095b80 (main), patch-id 067c1ba21537eba96292a04c13fd60e539f1a4a5. The fixture commits a .gitignore with /.codescout/derived.db*; doc create is read by key; link_scan runs without write=true; four tests of the removed bare-token citation resolution went. 8 tests, all pass.
