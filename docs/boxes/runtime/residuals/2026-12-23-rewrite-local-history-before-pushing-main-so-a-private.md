---
kind: entry
status: open
title: Rewrite local history before pushing main, so a private project name does not reach origin/main?
created: 2026-12-23
entry_kind: residual
log:
- '2026-12-23 open created codescout:1dc07a26-147e-42aa-b3b1-9be0e2cfda7b'
status_since: 2026-12-23
---

Waits for the operator, before the next push of main. fd4dc305 (eval/scripts/matrix.py) added the word, ae5ed9f6 removes it; origin/main's history does not hold it, 38 commits on side branches of origin do. A rewrite must also cover the branch operator-ask-limit, which contains fd4dc305, and the SHAs cited in quality/bugs and quality/frictions. scripts/check-oss-boundary.py reads current files only, so it does not stop the push.

**Promoted from:** scratch box of session 1dc07a26-147e-42aa-b3b1-9be0e2cfda7b, entry 2026-12-23-rewrite-local-history-before-pushing-main-so-a-private

## Now

2026-12-25: 8572b3b2 is on origin/experiments-albert (operator's word), pushed without a rewrite, so fd4dc305 is public there; the word already stood in 38 commits on origin. origin/main is at d61725f0 again after a push of about 7 minutes by mistake. Pushes of this repository go to origin experiments-albert, not main; a push to main also starts the workflow auto-bump. The rewrite of both public repositories is planned after 2026-12-27.
