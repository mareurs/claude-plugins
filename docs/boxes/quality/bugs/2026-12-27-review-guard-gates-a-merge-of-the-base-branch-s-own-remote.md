---
kind: entry
status: open
title: 'review-guard gates a merge of the base branch''s own remote copy, and branch: <base> in one plan opens commits on the base'
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-27
---

**Summary:** With `enforcement: strict` and several active plans, sdd's review-guard refuses `git merge origin/main` on `main`, which integrates no feature, and no approval releases it. A plan that says `branch: main` releases it, and it then also releases commits and pushes on `main` while other plans have no review.

**Symptom:** `git merge origin/main` on `main` with plans a and b: "Integration into main needs a review approval, but more than one active plan applies (a, b). …"

**Reproduction:** measured on commit f0d32b98 with the helpers of `sdd/hooks/review-guard.test.mjs`: two active plans, a (`branch: feat/a`) and b (`branch: feat/b`), base branch `main`, strict.

1. On `main`, `git merge origin/main` is denied.
2. Set `branch: main` in plan a and record a review of a at the tip of `main`. Plan b has no review.
3. `git commit -m x`, `git push` and `git merge origin/main` on `main` all pass. With `branch: feat/a` the commit and the push are denied until b has a review too.

**Root cause:** `sdd/hooks/review-guard.mjs`. In `main()` a merge on the base branch is gated whatever it merges: nothing asks whether the ref is the base's own remote copy. `pickFeature` takes the one plan whose `branch:` is the current branch, so a plan that names the base stands for every commit on the base, and the rule that each active plan needs a record is not reached. A new commit moves the tip, so the approval holds for one commit at a time.

**Evidence:** the outputs above. The code was read and the hook was run.

**Fix:** not decided. Two candidates: let a merge of `<remote>/<base>` or of `<base>` itself pass on the base branch, and ignore a plan whose `branch:` is the base (or refuse it with words that say so). Both change what the gate refuses.

**Tests added:** none for the gate. The words of the refusal say "the feature branch you integrate, never <base>".

**Resume:** decide the two candidates, then add a case for each beside `merge on base: the plan whose branch is the source decides` in `sdd/hooks/review-guard.test.mjs`.
