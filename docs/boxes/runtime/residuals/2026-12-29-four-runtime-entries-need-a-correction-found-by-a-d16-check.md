---
kind: entry
status: done
title: Four runtime entries need a correction, found by a D16 check of 2026-12-29; the operator decides at the next hygiene sweep
closed: 2026-12-29
created: 2026-12-29
entry_kind: residual
log:
- '2026-12-29 open created codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
- '2026-12-29 open -> done codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
status_since: 2026-12-29
---

A read-only D16 check on the Linux workstation, by a subagent. An edit of these entries is for the operator to approve (tracker hygiene is human-gated).

- `runtime/runtime/2026-11-24-linux-workstation-four-claude-code-profiles-are-live-with`: six profiles are live and `.env` lists six; proposal `dropped`, covered by `CLAUDE.local.md`, which is untracked. The entry on which plugins each profile enables also speaks of four.
- `runtime/runtime/2026-11-25-linux-workstation-the-retrieval-stack-starts-from-docker-s`: the dense container was made again on 2026-12-15 from the compose file of codescout; add that. The warning against `up` and `down` still holds.
- `runtime/runtime/2026-11-24-windows-work-box-another-host-scope-note-and-git-bash-is-a`: its scope note speaks of claims that stand in another, dropped entry; proposal: remove the note.
- `runtime/runtime/2026-11-26-codex-on-this-machine-codex-plugin-add-session-bridge-copies`: the rule is in `session-bridge/scripts/build.sh` and `tests/test-session-bridge-build-target.sh`; proposal `promoted`.

**Done when:** the operator said yes or no to each, and the entries say so.

## Closed

The four corrections were approved on 2026-12-29 and are made: two entries closed (`dropped`, `promoted`), two corrected. Left as it is: the entry on which plugins each profile enables. It is dated 2026-11-12 and speaks of four profiles; the next hygiene sweep measures it again.
