---
kind: entry
status: done
title: 'Operator decides: replace the path names of other organisations'' projects in public files, or leave them'
closed: 2026-12-26
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
- '2026-12-26 open -> done codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
status_since: 2026-12-26
---

**Waits for the operator.** Some fixtures name local paths of projects that belong to other organisations. This entry does not repeat the names, because this repository is public.

**Where:**
- `buddy/tests/create-buddy-eval/` and `codescout-companion/hooks/explore-inject.fixtures.jsonl` (line 24): the files are on `origin/main` already (checked 2026-12-26 by path; not checked line by line there).
- `codescout-companion/skills/box-layout/evals/report-poc-old-layout/place-files.sh`: on `origin/experiments-micurs`, not on `origin/main`.
- The generated copies under `harnesses/agy/` were reported too; not listed file by file.

**Counted 2026-12-26 by content, case ignored:** 58 files of `main` name one of these projects, most of them under `docs/`, against 32 of `origin/main`; the list above is not complete.

**So:** an edit cleans the current files only. The names stay in the published history unless that is rewritten, which is the decision of [[runtime/residuals/2026-12-23-rewrite-local-history-before-pushing-main-so-a-private]].

**Proposal:** replace them with neutral names in the current files before the next push, then run `tests/run-all.sh`.

## Closed

The operator said yes on 2026-12-26, the education project included. The current files of main name acme, client, report-poc and edproj instead (649cf390, plus two test commits); `scripts/check-oss-boundary.py` with the old names configured finds none. Not pushed. The names stay in the published history: rewriting it is not decided. The codescout repository has them in its own files and is not covered.
