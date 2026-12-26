---
kind: entry
status: fixed-verified
title: 'reconnaissance migration: the snag about restoring code-read files covers cutover export, but apply rewrites the same file (CLAUDE.md) and 44 more, and the screen does not list them'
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

**What happened (2026-11-28):** `references/migration.md` § Known snags says: after `cutover export`, restore every changed file outside `docs/` that code reads (`edited_code_read`). In report-poc that was `CLAUDE.md` (named by the memory anchors at `.codescout/memories/architecture.anchors.toml:109` and 41 more places). I restored it. Then `apply` of the mapping rewrote `[[reconnaissance-patterns:R-N]]` to `[[recon-recon:R-N]]` in `CLAUDE.md` again, and in 44 other files: 45 files, 90 changed lines, plus the 97 new entries. The `apply` output lists them as `written` next to the entries.

**Why it is a friction:** The snag names only `cutover export`. The proposal screen of `mapping.md` has no part for "files the apply rewrites for citations", so the user approved the screen without seeing 45 edited files, one of them code-read. I saw them only in a scratch-worktree dry run (`git status` there) and counted them for the review.

**What I did:** I kept the 45 files in the commit by exact names (the list is `apply`'s own `written`, so the staged set equals it), and told the user at the review step. Not verified: whether the anchors of the memories that name `CLAUDE.md` tolerate that edit. The user commits `CLAUDE.md` edits of the same kind every session, so I did not treat it as a blocker.

**Worth keeping:** Add a part to the proposal screen, or a line in § Known snags: `apply` rewrites citations of the old key in every document that cites it. List them (`jq '.written' <apply.json>` outside the new folder) at review, and flag any that is `edited_code_read`. Verified: `jq -r '.written[]' rp-apply2.json | grep -v '^docs/boxes/recon/recon/'` gave 45 paths, none with uncommitted changes.

## Closed

Fixed in ee4fc963: migration.md § Known snags now says apply rewrites citations in every citing document, and how to list them at review. test-recon-skill-split.sh passes (37/0).
