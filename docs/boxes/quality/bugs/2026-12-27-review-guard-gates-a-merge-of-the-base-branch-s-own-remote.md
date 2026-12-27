---
kind: entry
status: fixed
title: review-guard refuses git merge origin/main on main with several active plans, though git pull passes
claimed_by: dccb64c1
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> taken codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 edited:claimed_by codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 taken -> open codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 edited:title codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> taken codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 taken -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-27
---

**Summary:** With `enforcement: strict` and several active plans, sdd's review-guard refuses `git merge origin/main` on `main`, which integrates no feature, and no approval releases it.

**Fixed part (b2015746):** a plan with `branch: main` stood for every commit and push on `main`, while the other plans had no review. `pickFeature` in `sdd/hooks/review-guard.mjs` now leaves out a plan whose `branch:` is the base. Test: `a plan whose branch is the base does not stand for the other active plans`.

**Open part, waits for the operator:** let a merge of `<remote>/<base>` pass on the base branch. It loosens a gate, so the operator decides it, not the stand-in. Measured 2026-12-27 with plans a and b, strict: `git merge origin/main` and `git merge --ff-only origin/main` are denied; `git pull` and `git pull origin main` pass, and sdd-flow `references/gates.md` counts on that. So the merge gives an agent nothing that `git pull` does not, and `git pull` is the way out today.

**Resume:** on a yes, a merge whose ref is `<remote>/<base>` is not gated; add the case beside `merge on base: the plan whose branch is the source decides`.

## Closed

Both parts are fixed. The operator allowed the merge on 2026-12-27 ("da, permite merge-ul"): `isRemoteBase` in `sdd/hooks/review-guard.mjs` lets a merge of `<remote>/<base>` pass on the base branch. It stays gated with a second ref, when a local branch or a tag has that name, and when no such remote copy exists. Test: `merge on base: the remote copy of the base passes, and nothing else beside it`. Known limit: a second ref written after `2>&1` is not seen, because the command is split at `&`.
