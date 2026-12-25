---
kind: entry
status: inbox
title: 'tracker-hygiene D11: it reads the field Promoted-to and reports a clean zero where promotions are written elsewhere'
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 inbox created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
severity: low
status_since: 2026-12-25
---

**Observed:** a sweep of 2026-09-01 in another repository reported 0 findings. That repository writes promotions in prose inside the `**Promote-when:**` line ("REACHED, written to memory ..."); no entry has a `**Promoted-to:**` line. A later read of the same files found a promotion whose rule is not in the memory it names.

**Cost:** a lost lesson, reported as clean. The absence of the field looks the same as the absence of the claim.

**Now:** the D11 row fires on an active entry that "claims a promoted status"; `references/d11-promotion.md` names the field `Promoted-to` as the thing to check.

**Proposed change:** D11 reads the whole entry for a claim, and the sweep entry says how many entries it read and how many carry the field, so that a zero can be judged.
