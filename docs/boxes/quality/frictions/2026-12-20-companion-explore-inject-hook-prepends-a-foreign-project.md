---
kind: entry
status: fixed-verified
title: companion explore-inject hook prepends a foreign-project bootstrap to an Agent brief that only names another repo as read-only input
closed: 2026-12-29
created: 2026-12-20
entry_kind: friction
friction_kind: other
log:
- '2026-12-20 inbox created codescout:ed4fc7b4-ee55-4681-b51b-c8fc01684e32'
- '2026-12-29 inbox -> fixed-verified codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
severity: low
status_since: 2026-12-29
tool: Agent
---

## Evidence (auto)

- row 531918 · call:box recon/lessons · - · 2026-12-02 09:40:57.834 · exit code 2: box codescout/recon has no verb "lessons"; its verbs: none

**Moved from:** codescout `quality/frictions` entry `2026-12-02-companion-explore-inject-hook-prepends-a-foreign-project` (2026-12-20): the text or hook named here lives in this repository.

## Closed

Fixed by d2e73762 and 542259ec: the first repository that the brief names decides, not the first in the alphabet; when it is the session's own, no directive is added. **Measured 2026-12-29** on the 166 directives sent since 2026-12-19: the old rule was wrong in 42 (each of those briefs was read). Replayed with the new core: 95 unchanged, 41 gone, 2 corrected, 28 not decidable because the folders are gone, none new. **Known limit:** a brief that names a plan in its own repository first and then the repository to work in gets no directive; none of the 42 was of that shape.
