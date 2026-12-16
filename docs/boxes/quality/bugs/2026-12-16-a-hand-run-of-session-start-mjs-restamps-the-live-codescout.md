---
kind: entry
status: open
title: A hand run of session-start.mjs restamps the live codescout server with the fake session id
created: 2026-12-16
entry_kind: bug
log:
- '2026-12-16 open created codescout:6c9ebd17-73cd-4dd1-b30a-66ff51946c75'
severity: medium
status_since: 2026-12-16
---

**What happens:** `CLAUDE.md` § Development says to test a hook with `echo '{"cwd":"/some/path"}' | node codescout-companion/hooks/session-start.mjs`. Run from a shell of a live session with a `session_id` in the input, the hook walks its own ancestry, finds the codescout server of that session and writes the given id into its rendezvous slot (`codescout-companion/hooks/session-start.mjs`, the `stampSlotIfStale` block). It also overwrites `.codescout/cc_session_id`.

**Observed 2026-12-16:** after a run with `session_id` `probe-e2e`, every `run_command` of the session had `CLAUDE_CODE_SESSION_ID=probe-e2e`. `codescout box scratch add` then wrote two entries into a box of a session that does not exist. Nothing said so: the only sign was the `note: made the scratch box of session probe-e2e` line.

**Restore:** run the hook again from the same session with the real id and `"source":"resume"`.

**Fix options, not decided:** run the hand test under an environment that hides the server slots (`XDG_STATE_HOME=<temp dir>`), and say so in `CLAUDE.md`.
