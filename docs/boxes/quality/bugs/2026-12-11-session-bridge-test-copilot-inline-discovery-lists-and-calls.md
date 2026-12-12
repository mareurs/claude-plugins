---
kind: entry
status: fixed
title: session-bridge test copilot_inline_discovery_lists_and_calls_tools fails under a Claude Code ancestor, so release.sh session-bridge fails from a Claude session
closed: 2026-12-12
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 open created codescout:110b3d92-050d-4f06-b188-c6ffaf526042'
- '2026-12-12 open -> fixed codescout:110b3d92-050d-4f06-b188-c6ffaf526042'
severity: medium
status_since: 2026-12-12
---

**Summary:** what is broken, and who is affected.

**Symptom:** the exact observed behavior, verbatim.

**Reproduction:** copy-pasteable steps, with the output of `git rev-parse HEAD`.

**Root cause:** the mechanism, with `path:line`. Add one line for what measured it.

**Evidence:** quoted output, with its source.

**Fix:** where the change lives. A workaround stays `mitigated`.

**Tests added:** the regression test and its `path:line`, or why there is none.

**Resume:** the next concrete action.

## Now

Found 2026-12-11 while releasing session-bridge 0.8.2 from a Claude Code session. Test mcp-server/tests/discover.rs::copilot_inline_discovery_lists_and_calls_tools expects the error "Codex caller is not a loaded thread in its CODEX_HOME" but gets "no live session matches missing-session". Cause: caller_session (src/sessions.rs) walks the process tree upward from the server pid. A Claude Code ancestor makes it return that Claude session before the CODEX_THREAD_ID branch runs. The test removes CLAUDE_CODE_SESSION_ID and sets CODEX_*, but env vars do not change the ancestry. Verified: fails with all CLAUDE* vars unset under Claude Code; passes (2 passed) when started with setsid -f from outside the tree. Effect: scripts/release.sh session-bridge aborts at the build step from any Claude session. Workaround used: run release.sh in an orphan process (setsid -f) and wait on a done file. Fix direction: make the test hermetic (an isolated Roots or pid root with no Claude ancestor), or move the Codex-branch assertion to a unit test of caller_session.

## Closed

Fixed in a805dc19. The Codex refusal now has a unit test with an absent proc root (tests/sessions.rs, a_codex_caller_that_is_not_a_loaded_thread_is_refused), and the discover test only requires an error message. Verified under Claude Code: discover 2 passed, sessions 11 passed, clippy clean.
