---
kind: entry
status: done
title: The [recon] badge shows in every session, whether reconnaissance was called or not
closed: 2026-12-28
created: 2026-12-28
entry_kind: residual
log:
- '2026-12-28 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 open -> done codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
status_since: 2026-12-28
---

`codescout-companion/hooks/session-start.mjs` writes `recon-loaded` in every session, and the status line of buddy shows `[recon]` for it ("recon SKILL.md in scope"). The start text no longer names the skill, so the badge reports something that did not happen. Write the marker when the skill is called, or delete badge and marker.

## Closed

SessionStart writes no marker any more; `recon-active`, which the skill writes, feeds both states: bright for 30 minutes, then dim. The skill and `recon_count.py` write under agy's conversation id too. Released in codescout-companion 1.30.9 and buddy 0.15.3.

- **SHA:** 007de563b20365da285e711974effbc27f62b3e7, 1808aa001733757a1689ff9e51db3cd3ae684a66 (main)
- **patch-id:** 928714adf5fae2a8f7a95ad1dab50aaed89bf968, 0e53d96479a1bc8d0255a04e234e94b0fcc58be5
