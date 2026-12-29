---
kind: entry
status: done
title: See the [recon] badge live in agy after a scout
closed: 2026-12-29
created: 2026-12-28
entry_kind: residual
log:
- '2026-12-28 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-29 open -> done codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

Since 1808aa00 the skill writes its marker under `ANTIGRAVITY_CONVERSATION_ID`, and the agy status line reads that folder. Only the tests show it (`tests/test-recon-count.sh`, `harnesses/agy/tests/test_statusline.py`).

**Done when:** a real agy conversation runs reconnaissance and its status line shows `[recon•]`.
**Needs:** one agy conversation on a build that holds companion 1.30.9.

## Closed

Seen live on 2026-12-29 in agy 1.6.5, a throwaway repository: after `/codescout-companion:reconnaissance` the status line showed `cs: 5 calls [recon•]`, and `.buddy/<conversation id>/recon-active` was there.
