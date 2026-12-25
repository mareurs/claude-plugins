---
kind: entry
status: fixed
title: 'session-bridge: the Claude Code mod cuts a session name at its first space, so post_notice(to=<name with spaces>) never wakes the target'
closed: 2026-12-25
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
- '2026-12-25 open -> fixed codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: medium
status_since: 2026-12-25
---

**Summary:** `parseRows` in `session-bridge/hooks/dm-core.ts` reads each field of a `list_sessions` row with `(\w+)=(\S+)`, so `name=Skill transcripts-miner` becomes `Skill`.

**Symptom:** `post_notice(to="Skill transcripts-miner")` from Claude Code finds no row in the mod, so the bridge queues the notice and an idle session is not woken. `to="Skill"`, which the bridge would refuse, does match.

**Reproduced:** 2026-12-25, `parseRows` run in node on a real row: name `Skill`, full name gives no target, first word gives the session.

**Fix:** read the name up to the next ` kind=` or ` status=`, and `uds=` only at the end of the row.

## Closed

Fixed in 14e3d8fc, with a test in session-bridge/tests/dm.test.ts.
