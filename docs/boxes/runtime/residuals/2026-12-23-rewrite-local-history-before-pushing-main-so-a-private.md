---
kind: entry
status: done
title: Rewrite local history before pushing main, so a private project name does not reach origin/main?
closed: 2026-12-26
created: 2026-12-23
entry_kind: residual
log:
- '2026-12-23 open created codescout:1dc07a26-147e-42aa-b3b1-9be0e2cfda7b'
- '2026-12-26 open -> done codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
status_since: 2026-12-26
---

Waits for the operator, before the next push of main. fd4dc305 (eval/scripts/matrix.py) added the word, ae5ed9f6 removes it; origin/main's history does not hold it, 38 commits on side branches of origin do. A rewrite must also cover the branch operator-ask-limit, which contains fd4dc305, and the SHAs cited in quality/bugs and quality/frictions. scripts/check-oss-boundary.py reads current files only, so it does not stop the push.

**Promoted from:** scratch box of session 1dc07a26-147e-42aa-b3b1-9be0e2cfda7b, entry 2026-12-23-rewrite-local-history-before-pushing-main-so-a-private

## Now

2026-12-25: origin/experiments-albert holds 025c9121, pushed on the operator's word without a rewrite, so fd4dc305 is public there; the word already stood in 38 commits on origin. origin/main is at d61725f0, after a push of about 7 minutes by mistake. The rewrite of both public repositories is planned after 2026-12-27. It also changes experiments-albert in both, so its external user must be told before the forced push.

2026-12-25, measured at main 7c085e55 against the live heads of origin (two private names, both in `.codescout/private-tokens.txt`; diffs and commit messages searched, case ignored):

- origin/main holds neither name. Local main has 1,532 commits that origin/main lacks; 46 of them hold a name, the first is 176dde2c (2026-11-29). fc327952 (the design of transcripts-miner) is one of them; the current files of main are clean.
- Public already: `experiments-micurs` (44 commits, clean tip) and `experiments-mod` (8 commits, and 8 files at its tip). `git ls-remote` shows no `experiments-albert` on origin now, so check the note above. The repository is public and has 2 forks, which a rewrite does not reach.
- A rewrite from 176dde2c gives 1,076 commits of main a new id. 294 of the old ids are cited in 188 tracked files, 163 of them under `docs/boxes`.
- `git-filter-repo` is not installed on the workstation.

scripts/check-oss-boundary.py reads current files only.

## Closed

The operator decided on 2026-12-26: no rewrite of the history. The two names may reach origin/main; they are public already on two branches of origin. The push of main no longer waits for this entry, only for the operator's word to push.
