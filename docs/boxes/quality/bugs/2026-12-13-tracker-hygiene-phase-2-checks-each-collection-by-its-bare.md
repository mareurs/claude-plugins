---
kind: entry
status: fixed
title: tracker-hygiene Phase 2 checks each collection by its bare key, so a name that several boxes hold checks only one
closed: 2026-12-13
created: 2026-12-13
entry_kind: bug
log:
- '2026-12-13 open created codescout:581c036b-ff07-4884-b1bc-581260ce2bc0'
- '2026-12-13 open -> fixed codescout:581c036b-ff07-4884-b1bc-581260ce2bc0'
severity: medium
status_since: 2026-12-13
---

**What happens:** `codescout-companion/skills/tracker-hygiene/SKILL.md` Phase 2, "Boxes": "for each collection of `codescout box --json`, run `codescout box <key> check`". In that JSON `key` is the bare collection name. In the codescout checkout (2026-12-13, codescout 0.15.0) `probes` exists in `knowledge/`, `quality/` and `runtime/`; `codescout box probes check --json` answers with scope `docs/boxes/runtime/probes` and no error. So the sweep checks `runtime/probes` three times and never checks `quality/probes` (39 entries) or `knowledge/probes`.

**Fix (skill text):** use the collection's `address` (`<box>/<collection>`), not `key`.

**Seen by:** the box-layout and tracker-hygiene review of 2026-12-13.

## Closed

Fixed in 218b0ff4 (merged in a4c3af60): tracker-hygiene Phase 2 runs `codescout box <address> check` with each collection's `address`; the pins in tracker-hygiene.test.sh require `<address>` and forbid the bare `<key> check` form.
