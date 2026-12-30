---
kind: entry
status: fixed
title: Path-scoped constitution rules do not reach a linked worktree whose own commit has no constitution box
claimed_by: 9bb52739
closed: 2026-12-30
created: 2026-12-30
entry_kind: bug
log:
- '2026-12-30 open created codescout:a5df1763-2b2a-4ecd-a477-eb4ca3bf4205'
- '2026-12-30 edited:claimed_by codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
- '2026-12-30 open -> fixed codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
severity: low
status_since: 2026-12-30
---

**What happens:** `hasConstitution` (`codescout-companion/hooks/core/edit-guards.mjs`) looks for `docs/boxes/*/constitution/readme.md` in the nearest git root only. In a linked worktree on a commit from before the box it returns false, and `constitutionDenyReason` ends before it asks the binary. The binary answers there with the rules of the main checkout (codescout residual `2026-12-30-constitution-check-in-a-linked-worktree-reads-the-worktree-s`), so the pre-check is narrower than the binary. Found and reproduced by a reviewer, 2026-12-30: 22 of 23 linked worktrees of codescout had no box.

**Not affected:** a rule without `paths`; `constitution-brief.mjs` has no such pre-check. The one rule in force in codescout has no `paths`.

**Fix:** when the git root is a linked worktree, also look in its main checkout (the `.git` file names it). Test: a worktree without the box, a main checkout with a path rule, a write to a matching path is denied.

## Closed

Fixed in 99dae055 (merged in b90e7f56): hasConstitution also checks the main checkout when cwd is inside a linked worktree; verified in edit-guards.test.mjs, constitution-guard.test.sh, and against the real codescout binary (3 mutants killed).
