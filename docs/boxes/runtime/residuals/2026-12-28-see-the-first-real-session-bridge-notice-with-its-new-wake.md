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
