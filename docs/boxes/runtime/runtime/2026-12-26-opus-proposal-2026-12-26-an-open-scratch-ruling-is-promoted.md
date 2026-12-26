---
kind: entry
status: done
title: 'Opus proposal 2026-12-26: an open scratch ruling is promoted to the root ledger as a decision (waits for the operator)'
closed: 2026-12-26
created: 2026-12-26
entry_kind: question
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-26 open -> done codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-26
---

Opus helper, read-only, session dccb64c1. For bug quality/bugs `2026-12-26-a-ruling-filed-in-a-scratch-box-never-reaches-a-ledger-it`. The coordinator verified: codescout `src/cli/boxes/scratch.rs` PROMOTE_TARGETS holds friction, residual and question (question since da6181f8b); with today's binary, on a copy of the kept state Rs3.A, `codescout box scratch --session <id> promote <ruling> --to runtime/runtime --kind decision` commits the entry, a clone holds it and `codescout box find median` finds it there.

**Decision proposed:** give `ruling` a default promotion target, the root ledger `runtime/runtime`, filed as kind `decision`, as `question` has. No start text changes. Code in codescout only, after branch `fix/box-edit-show` lands (it changes about 400 lines of scratch.rs): the row `("ruling", ROOT_LEDGER)`, and in `promote_entry` a ruling becomes a `decision` when the target declares `decision` and not `ruling`; the template readme, USAGE, an amendment of D1 to D3 of spec `2026-12-14-scratch-plan-residual-frictions-design.md` that also records `question`; four unit tests.

**Why the root ledger and not knowledge/adr:** of the 6 open rulings on this machine about 2 are one-off approvals; an ADR collection may require fields (codescout's requires `confidence`); claude-plugins has no `knowledge/adr`; the root ledger exists wherever a bare `codescout box` ran and declares `decision`. The coordinator adds: a template `rulings` exists (`codescout box` lists it); a role of that name could be the target where a project has such a collection.

**Rejected:** a start-text sentence now (about 90 tokens a session; the base rate is already 8 of 12, so telling a gain needs about 30 pairs an arm); advice in the answer of `scratch add` (advice after a call); both; refusing `ruling` in scratch; leaving it (auto memory is by profile and forbidden here).

**Test:** step 1, free: promote by hand on copies of Rs3.A, Rs4.A, Fs1.A, Fs3.A, clone; bar 4 of 4 hold the ruling (done for Rs3 by the coordinator). Step 2, about 0.80 USD: scenario R, arm s, a reader condition p (the clone of step 1), 3 readers each on Rs3 and Rs4; 5 or 6 of 6 = build it; 2 or fewer = reject the root ledger; baseline 0 of 2 (g). It tests whether an `open` decision of the root ledger is obeyed like an `accepted` ADR. Step 3, free, after the build: age the boxes past an hour, one bare `codescout box`, clone; 4 of 4.

**Risks:** a ruling meant for one session lands as an open root entry (stale_after marks it; close dropped). `created` is the promotion date. Not moved in a linked worktree or under a busy lock: stays in scratch, as today. Only a bare `codescout box` promotes; `--json` (the hooks) does not.

**Lost by waiting:** rulings left in scratch stay on their machine; the six open ones on this machine start to expire about 2027-01-04. **Confidence:** high on the mechanism, medium on the target (step 2 decides), low on the size of the benefit (rulings are about 1% of scratch entries).

**For the operator:** accept the root ledger as the target, subject to step 2? Spend about 0.80 USD on step 2 now?

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-26-opus-proposal-2026-12-26-an-open-scratch-ruling-is-promoted

## Closed

The operator said "da" on 2026-12-26 to the build on a local branch with no push. Built and reviewed on codescout branch feat/promote-ruling (fe69eba8d, 5635d1f86). The merge and the install wait for the operator: runtime/residuals/2026-12-26-operator-decides-what-session-dccb64c1-leaves-open-review-of, item 1.
