---
kind: entry
status: fixed-verified
title: 'session-bridge: a notice of another session is announced as a Stop hook blocking error'
closed: 2026-12-28
created: 2026-12-28
entry_kind: friction
log:
- '2026-12-28 inbox created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 inbox -> fixed-verified codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
status_since: 2026-12-28
---

`session-bridge/hooks/hooks.json` has two `asyncRewake` hooks with no `rewakeMessage`, so Claude Code should put "Stop hook blocking error from command ..." before a notice of another session, as it did for the job watcher of codescout-companion. Read in the file, not run. Fix: name `rewakeMessage` and `rewakeSummary` there too, with a check beside WAKE_TEXT in `tests/test-manifest-split.sh`.

## Closed

Fixed on 2026-12-28: `rewakeMessage` ("session-bridge delivers:") and `rewakeSummary` on both watchers in `session-bridge/hooks/hooks.json`; the check stands in `tests/test-manifest-split.sh`. Checked live, one headless haiku session an arm, with the hooks file of the plugin and a stub that sent the text of a notice: with the old label the model said that the notice reports a blocked action, with the new one that it reports no failure and comes from the other session. Not checked: a real notice in a terminal session.
