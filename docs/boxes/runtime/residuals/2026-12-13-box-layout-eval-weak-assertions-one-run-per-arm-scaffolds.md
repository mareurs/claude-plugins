---
kind: entry
status: open
title: 'box-layout eval: weak assertions, one run per arm, scaffolds abort without a source checkout'
created: 2026-12-13
entry_kind: residual
log:
- '2026-12-13 open created codescout:581c036b-ff07-4884-b1bc-581260ce2bc0'
source: docs/superpowers/plans/2026-12-13-box-layout-current-box-model.md
status_since: 2026-12-13
topics:
- box-layout
---

**What is open:** iteration 1 of the box-layout eval (4 cases x 2 arms, N=1; with_skill 15/15, old_skill 9/15) has assertions that do not discriminate (codescout-system-box #2 and #3, report-poc #1, #3, #4, fresh-repo-record #1 and #2) and two that pass vacuously for the empty old plan (non-default-boxes #1, #5; #3 passed because `raw` and `project-notes` did not exist at the original snapshot). Each case has one run per arm, so variance is unknown. External `place-files.sh` scaffolds abort when a source checkout (`codescout`, `report-poc`) is absent. The viewer (a static HTML in the session scratchpad) is not kept. The `prompt-hamsa` audit `2026-12-13-box-layout-skill-md-one-idea-the-layout-is-what-codescout` has an empty Outcome.

**Done when:** the weak assertions are tightened, the cases run at least 3 times per arm, the scaffolds skip with a message when a source is absent, and the hamsa audit is closed with held, partial or failed.

**From:** Task 7 (eval), final whole-branch review.

## Now

562a6bf2 handles missing sources before the three external scaffolds write to the evaluation directory. They report the required environment variable and exit 77. The preparation plan excludes both arms on a skip and preserves failures for other nonzero exits. Five focused checks passed, covering missing prerequisites, a fresh fixture with its input available, and an invalid clone source. Tightening the historical graders and collecting three runs per arm remain open, along with the original audit outcome.
