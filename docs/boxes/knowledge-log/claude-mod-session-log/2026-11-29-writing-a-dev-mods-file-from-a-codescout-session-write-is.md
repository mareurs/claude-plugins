---
kind: entry
status: open
title: 'writing a dev-mods file from a codescout session: Write is denied by the companion hook, create_file refuses outside the project root and needs one @ack per new folder'
created: 2026-11-29
entry_kind: friction
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
status_since: 2026-11-29
---

The mod folder (/home/marius/.claude-codemode/dev-mods/<session>/<mod>/) is outside the project root. The native Write is denied by the companion hook ("use create_file"), create_file answers `pending_ack`, and the ack approves one folder (hooks, .claude-plugin, types, the mod root) until the next activation. Four folders meant four acks. edit_file and run_command (cd + tsc, validate, test) work there without one once the file exists.
