---
kind: entry
status: fixed-verified
title: 'reconnaissance migration: apply refuses an entry key that another collection already holds, and references/migration.md does not say to set overrides.R-N.slug'
closed: 2026-12-06
created: 2026-11-28
entry_kind: friction
friction_kind: discoverability
log:
- '2026-11-28 inbox created codescout:5fa0112c-e156-4190-8c8b-ba18b8de369b'
- '2026-12-06 inbox -> fixed-verified codescout:2994b226-b5de-45f4-9333-f65d525eed7e'
severity: low
status_since: 2026-12-06
tool: codescout trackers apply
---

**What happened (2026-11-28):** I moved `docs/trackers/reconnaissance-patterns.md` of report-poc into the existing collection `recon/recon`, with the mapping draft of `codescout-companion/skills/reconnaissance/references/migration.md`. `apply` exited 1 and wrote nothing: `R-1: the key 2026-07-20-grep-against-a-run-command-cmd-buffer-silently-false is already used by docs/boxes/data-readiness/detached-app-session-log/2026-07-20-grep-against-a-run-command-cmd-buffer-silently-false.md. Set overrides.R-1.slug.`

**Cause:** An entry key is `<date>-<slug of the title>`. Two records with the same date and the same title (here [[2026-07-28-spec-testing-sections-assert-on-the-harness-and-harness:R-1]] and a finding of another ledger that had been migrated earlier the same day) get the same key, and the key is unique across the repository, not per collection.

**What I did:** I added `[overrides."R-1"] slug = "r-1-grep-against-a-run-command-cmd-buffer-silently-false"` and ran `apply` again: exit 0.

**Why it is a friction:** `references/migration.md` gives a mapping draft with no `overrides` and says nothing about key collisions. `mapping.md` of `migrating-trackers` says only that an override `slug` "resolves a name collision". The refusal came at `apply`, after the proposal screen was approved, so the screen did not show the slug. A dry run in a scratch worktree (`apply` with `LIBRARIAN_DB` pointing at no file) shows the refusal before the approval, and I used it for that reason.

**Worth keeping:** In `migration.md` (and in Step 3 of `migrating-trackers`), tell the agent to run `apply` once in a scratch worktree before the proposal screen, or to list the titles that already exist as entry keys in other collections, and to put each `overrides.<token>.slug` on the screen (part 4). Verified: the refusal names the record and the key; no file was written.

## Closed

Fixed in ee4fc963: migration.md § Known snags now names the key collision, the overrides slug and the scratch dry run. test-recon-skill-split.sh passes (37/0).
