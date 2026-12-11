---
kind: entry
status: open
title: 'box-layout bootstrap: a decline at step 3 leaves an uncommitted root-ledger skeleton that check no longer reports'
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 open created codescout:d10869c4-fb1b-4592-8bd2-197aa058f794'
severity: low
status_since: 2026-12-11
---

**What happens:** the bootstrap of `codescout-companion/skills/box-layout/references/execute.md` has three steps, each its own approval: commit the derived-db line of `.gitignore`, `codescout box new runtime --title Runtime`, commit the paths it prints. When the operator approves step 2 and declines step 3, the skeleton (`docs/boxes/runtime/runtime/readme.md`, `.codescout/`) stays in the tree uncommitted. The next run of `codescout box check --json` then exits 0 with no `not_done`, so the survey of section 1 does not stop, and the Gate does not ask for the bootstrap again. `codescout box runtime/runtime add` then exits 0 and prints the key, but leaves the entry uncommitted: its only signal is a line on stderr, `not committed: docs/boxes/runtime/runtime/readme.md is not committed`.

**Seen by:** the whole-branch review of the box-layout diet plan (2026-12-11), measured on codescout 0.15.0 in a scratch repo. The old Gate (a test for a `runtime` collection) had the same blind spot, so the new survey order did not add it.

**Fix (skill text):** when the operator declines step 3, the text names the paths step 2 left uncommitted and says the next run will not report them; or the survey runs `git status --short` on `docs/boxes/` and `.codescout/` after `check` answers without `not_done`. The spec of the diet plan rejected a `git status` test as the Gate's only test (false positives on a skeleton the operator made on purpose), so the first form is the smaller one.
