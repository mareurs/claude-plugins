---
kind: entry
status: open
title: 'code mode statusline: the StatusLine ui.render hook plus buddy''s statusline.py gives pet, cs: and skills with no copy of buddy''s logic'
created: 2026-11-29
entry_kind: win
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
status_since: 2026-11-29
---

Mod `code-status` (dev-mods folder of this session, profile ~/.claude-codemode): a `ui.render` hook on `StatusLine` rewrites `e.props.text` with the output of `buddy/scripts/statusline.py` (run with `$.process.run`, stdin the session JSON, `session_id` from the basename of `$.session.info().transcriptPath`), and appends gauges (branch, ctx, 5h, 7d, cost) to the pet's first row, which buddy leaves empty. Without it the gauges need a sixth row and the engine cuts the line at 5 rows. A test with mocks (`claude plugin test`) shows the finished text. Needs `buddy@sdd-misc-plugins` installed in the profile: its hooks write the state the statusline reads.
