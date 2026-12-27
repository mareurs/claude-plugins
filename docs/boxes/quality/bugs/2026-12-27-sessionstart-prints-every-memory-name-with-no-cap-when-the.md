---
kind: entry
status: fixed
title: SessionStart prints every memory name with no cap when the project has no memories box
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

**Effect:** a fixture with 301 topics gave a payload of 11,819 B (2026-12-27), over the size where Claude Code cuts a hook payload to a 2 KB preview. CLAUDE.md § codescout-companion says the size must not depend on a user file.
**Where:** `codescout-companion/hooks/session-start.mjs`, the block built from `CS_MEMORY_NAMES`. No test covers it.
**Fix:** a cap with a count and `memory(action="list")`, and a case in `tests/test-session-start-payload.sh`.

## Closed

Fixed in 70d11ec3: the list is capped at 400 characters, the rest is counted, and `memory(action="list")` is named. A fixture with 342 topics went from 11,947 B to 3,213 B (`tests/test-session-start-payload.sh`, Test 8b, red before the fix).
