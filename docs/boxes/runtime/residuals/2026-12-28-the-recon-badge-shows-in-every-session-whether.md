---
kind: entry
status: open
title: The [recon] badge shows in every session, whether reconnaissance was called or not
created: 2026-12-28
entry_kind: residual
log:
- '2026-12-28 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
status_since: 2026-12-28
---

`codescout-companion/hooks/session-start.mjs` writes `recon-loaded` in every session, and the status line of buddy shows `[recon]` for it ("recon SKILL.md in scope"). The start text no longer names the skill, so the badge reports something that did not happen. Write the marker when the skill is called, or delete badge and marker.
