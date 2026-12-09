---
kind: entry
status: open
title: 'plugin settings: Buddy verdict migration missed the OpenCode sidebar'
created: 2026-12-09
entry_kind: friction
log:
- '2026-12-09 open created codescout:anonymous'
status_since: 2026-12-09
---

**What happened:** `afe11d9e` moved verdict duration into the Claude Code profile. The OpenCode sidebar also starts `buddy/scripts/statusline.py` through `renderBuddy` in `harnesses/opencode/tui/buddy/tui.js`. Its render cache did not track the new marker, and its 60-second fast polling window could end before a verdict with an inclusive 60-second duration had expired.

**What I did:** Routed the sidebar renderer to the OpenCode profile and tracked its marker in `inputsKey`. Kept fast polling long enough to re-render after the maximum duration. Observed the regression tests fail before both changes.

**Worth keeping:** Before moving a renderer setting, trace every host launcher and every cache key that controls when the renderer runs.
