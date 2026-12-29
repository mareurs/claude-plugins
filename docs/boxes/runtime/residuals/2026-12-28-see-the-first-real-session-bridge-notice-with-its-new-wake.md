---
kind: entry
status: open
title: See the first real session-bridge notice with its new wake label in a terminal session
created: 2026-12-28
entry_kind: residual
log:
- '2026-12-28 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
status_since: 2026-12-28
---

The wake label of session-bridge (64b35d2f) is checked with a stub that sent the text of a notice to a headless session. The real watcher does not run under `claude -p` (`run.sh`), so a real notice in a terminal session is not seen yet. It needs a session that loaded the plugin after 64b35d2f. Done when a transcript holds "session-bridge delivers: Notice from session": grep the newest transcripts of the profiles.

## Now

2026-12-29: no transcript holds the label yet. It shows only on a narrow road: an addressed notice that was queued (the target has no socket, the socket refused, or the wake plafond was reached), for an idle session of a profile that holds `session-bridge-wake` (here `~/.claude-stef` and `~/.claude-codemode`). An addressed notice normally goes in by the socket, and a broadcast wakes nobody.

**To make the event:** an idle session of `~/.claude-stef`, then two `post_notice(to=…)` within 60 s: the first goes by the socket, the second is queued, and the watcher wakes the session with the label when the minute is over. Read the screen before any key is sent to it: a profile whose login has ended opens a login dialog first.
