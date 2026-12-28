---
kind: entry
status: fixed
title: 'review-range.test.mjs and codescout-json-caller.test.mjs leave their temp repositories behind: 2,386 folders, 299 MB in /tmp'
claimed_by: a703132e-7c6c-4bb0-a792-a09ab1016d6e
closed: 2026-12-28
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
- '2026-12-28 open -> taken codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 edited:claimed_by codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 taken -> fixed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: low
status_since: 2026-12-28
---

**Seen 2026-12-28:** `/tmp` held 2,386 `review-range-*` folders, 299 MB in all, each a git repository. One whole suite run leaves 18 of them. `/tmp` is a tmpfs of 16 GB with a quota that all sessions share; it filled up on 2026-12-27 and a whole run of the suite went red with "Disk quota exceeded".

**Cause:** `codescout-companion/hooks/core/review-range.test.mjs:20` calls `mkdtempSync(join(tmpdir(), 'review-range-'))` and removes nothing. `codescout-companion/hooks/codescout-json-caller.test.mjs:10` makes `cs-json-*` the same way (2 left per run; its code was not read further).

**Fix:** remove the folders in an `after` hook, as `edit-guards.test.mjs` does with its `roots`. Check: a run of each file with an empty TMPDIR leaves it empty.

**Smaller since 2026-12-28:** new agent sessions have TMPDIR=~/.cache/cc-tmp, on disk, cleaned after 7 days. The folders already in `/tmp` stay until a restart.

## Closed

Fixed in `97137d87` (2026-12-28): both files remove their folders at exit. A run of each leaves an empty TMPDIR empty. The old folders in `/tmp` were not touched.
