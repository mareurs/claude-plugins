---
kind: entry
status: open
title: 'box-layout survey: ''codescout box --json'' makes an uncommitted runtime skeleton, so the Gate''s ''no runtime collection'' test never fires'
created: 2026-12-10
entry_kind: bug
log:
- '2026-12-10 open created codescout:d10869c4-fb1b-4592-8bd2-197aa058f794'
severity: medium
status_since: 2026-12-10
---

**What happens:** In a git repo with no root ledger, `codescout box check --json` answers `{"done":false,"not_done":"this repository has no root ledger; make it with: codescout box new runtime --title Runtime"}`. The next call of the survey, `codescout box --json`, makes the skeleton itself: it modifies `.gitignore` and creates `.codescout/` and `docs/` (`git status --short`: ` M .gitignore`, `?? .codescout/`, `?? docs/`), commits nothing, and afterwards `codescout box check --json` no longer reports a missing root ledger. Verified on a scratch repo (codescout 0.15.0).

**Effect on the skill:** `codescout-companion/skills/box-layout/SKILL.md` says the survey "writes nothing to the project tree" (line 21), and its Gate asks for the root-ledger bootstrap (three approvals: a `.gitignore` check, `codescout box new runtime`, a commit) when the repository has no `runtime` collection. After `codescout box --json` ran, the survey sees a `runtime/runtime` collection, the Gate's test is false, and the uncommitted skeleton goes unreported: the first `runtime/runtime add` prints `not committed: docs/boxes/runtime/runtime/readme.md is not committed`.

**Found by:** the end-to-end walk of the final review of the box-layout default-layout plan. The text of both lines predates that branch.

**Open:** either the survey runs `codescout box check --json` first and stops on `not_done`, or the Gate tests for the uncommitted skeleton. The binary's silent write in a read-looking call is also worth a report to the codescout repository.
