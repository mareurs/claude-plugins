---
kind: entry
status: fixed
title: 'session-bridge: a broadcast notice body is cut at 600 characters with no mark, and the tool text promises 4000'
closed: 2026-12-25
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
- '2026-12-25 open -> fixed codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: medium
status_since: 2026-12-25
---

`render_nudge` in `session-bridge/mcp-server/src/deliver.rs` puts `cut(&clean(&n.body), BODY_CHARS)` in the text: 600 characters, cut mid-word, with no `…` and no pointer to the rest. The `body` description of `post_notice` advises 4000 characters. Only the skill coordinating-sessions names the 600.

Measured by a subagent on the transcripts of six Claude Code profiles (2026-11-17 to 2026-12-25): 136 of 245 real broadcasts had a longer body. The code was read by the filing session; the count was not repeated.

**Fix idea:** end a cut body with `…` and the command that prints the notice whole; name the 600 in the argument description.

## Closed

Fixed in 25b74cbe: a cut body ends with a mark and names `session-bridge notice <seq>`, which prints the notice whole; the argument text names the 600. Tests: the_body_is_cut_to_600_characters_not_bytes, notice_prints_one_notice_whole_and_no_escape_sequence.
