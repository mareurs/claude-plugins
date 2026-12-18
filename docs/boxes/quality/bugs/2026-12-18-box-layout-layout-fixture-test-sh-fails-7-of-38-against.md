---
kind: entry
status: fixed
title: box-layout layout-fixture.test.sh fails 7 of 38 against codescout 0.15.0 and blocks release.sh pre-flight
closed: 2026-12-18
created: 2026-12-18
entry_kind: bug
log:
- '2026-12-18 open created codescout:20871b4a-2d99-4824-9cc9-df21314702e7'
- '2026-12-18 open -> fixed codescout:6fcb259f-ee98-423f-ac9f-319535941291'
severity: medium
status_since: 2026-12-18
---

**Observed (2026-12-18, clean tree at 5fe7504f):** `bash codescout-companion/skills/box-layout/layout-fixture.test.sh` prints `31 passed, 7 failed`. `./scripts/release.sh session-bridge patch` aborts in pre-flight on it ("Failed suites: layout-fixture.test.sh"), so no plugin can be released.

**Cause (verified):** the F cases (lines 135-188) expect `codescout box --json` in a repository with no root ledger to make an uncommitted skeleton (` M .gitignore`, `?? .codescout/`, `?? docs/`) and exit 0. The installed binary (`codescout 0.15.0`) answers exit 2 with `{"shown":false,"not_shown":"no boxes in this repository"}` and writes nothing. The test and the skill text that it pins (`references/execute.md`) describe the old contract.

**Not session-bridge:** the test reads nothing from session-bridge; session-bridge's own suites, clippy and build.sh are green.

**To decide (box-layout owner):** either the binary's refusal is the new contract (update the F cases and the skill text) or the binary regressed (file it in the codescout repository).

## Closed

Binary contract changed (codescout 0.15.0): box --json and box check --json refuse with exit 2, shown false, in a repository with no root ledger; bare box still writes the skeleton. Skill text and F cases updated in 78e12e74; layout-fixture.test.sh 37 passed, 0 failed.
