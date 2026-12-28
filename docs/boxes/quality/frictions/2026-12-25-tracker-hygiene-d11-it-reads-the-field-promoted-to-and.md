---
kind: entry
status: fixed-verified
title: 'tracker-hygiene D11: it reads the field Promoted-to and reports a clean zero where promotions are written elsewhere'
closed: 2026-12-28
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 inbox created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
- '2026-12-28 inbox -> fixed-verified codescout:943dc9ff-948c-463a-98de-8b5947a7b15b'
severity: low
status_since: 2026-12-28
---

**Observed:** a sweep of 2026-09-01 in another repository reported 0 findings. That repository writes promotions in prose inside the `**Promote-when:**` line ("REACHED, written to memory ..."); no entry has a `**Promoted-to:**` line. A later read of the same files found a promotion whose rule is not in the memory it names.

**Cost:** a lost lesson, reported as clean. The absence of the field looks the same as the absence of the claim.

**Now:** the D11 row fires on an active entry that "claims a promoted status"; `references/d11-promotion.md` names the field `Promoted-to` as the thing to check.

**Proposed change:** D11 reads the whole entry for a claim, and the sweep entry says how many entries it read and how many carry the field, so that a zero can be judged.

## Closed

Fixed in f2e996c2 (merge). D11 fires on a claim in a field or in prose, `references/d11-promotion.md` gives the search, and the sweep entry counts the entries, the fields and the claims.
Eval case 15, 4 models, n=3: 0.81 before, 1.00 after. The search prints 101 lines in codescout and finds two claims that carry no `Promoted-to:` field. No full sweep has run on the new text yet.
