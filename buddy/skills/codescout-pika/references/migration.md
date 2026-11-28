# Move the old Pika trackers into the pika box

Read this only when `docs/trackers/codescout-usage-frictions.md` or `docs/trackers/codescout-usage-hookify.md` exists in the repository. The `U-N` records become `friction` entries and the `H-N` records become `hookify` entries of the pika box. Run the loop of skill `codescout-companion:migrating-trackers` once per tracker: frictions first, then hookify (an `H-N` cites `U-N`).

## Order

1. **Ignore line.** If `.gitignore` lacks `/.codescout/derived.db*`, add it and commit that file alone, before `box new`.
2. **Worktree.** Test in a worktree that is not under the system temp directory (core refuses one there). A shared checkout may hold other sessions' work, and `cutover export` rewrites hundreds of files.
3. **Box.** If `codescout box` does not list `pika`, run `codescout box new <skill dir>/pika-box pika --title "Codescout usage"` and the two commit lines it prints. `<skill dir>` is the "Base directory for this skill" path.
4. **Inventory and mapping** for the first tracker. Draft the mapping below, show the one screen, and wait for the user.
5. **Cutover.** `apply` refuses until the identity cutover is committed. Follow Step 0.4 of `migrating-trackers`: `cutover plan`, show it, `cutover export` on the user's word. Then do what the snags say before you commit.
6. **Apply, check, review, commit** (Steps 5 to 8 of the loop). `check` before the commit, never after. Then the second tracker.

## Mapping draft (frictions)

```toml
sidecar = "retire"
entry_kind = "friction"
status_source = "body_label"
status_none = "open"

[[sources]]
path = "docs/trackers/codescout-usage-frictions.md"
kind = "file"

[target]
box = "pika"
collection = "pika"
lifetime = "ledger"
existing = true
```

Write `[status_map]` from the `status_values` of the inventory, one line per raw word. The map is by whole word: the raw status is free text ("fixed in 466646394.", "open. no new hook"). `[[sections]]` takes one `to = "drop"` block each for the blank lead-in, the title and the template section; take the `start` lines from the inventory. `[code_mentions]`: a comment that cites a `U-N` is `comment`, a measurement file is `fixture`, code that parses the tracker is `reader` and blocks the move. The hookify mapping is the same with `entry_kind = "hookify"` and its own sources, sections and words.

## Status map

| Raw status | Box status |
|---|---|
| `open…` (any text after it), `partly fixed…`, `partially fixed…` | `open` |
| `fixed…`, `fixed-verified…` | `landed` |
| `mitigated…` | read the record: `landed` when the fix is in; `open` when only part is done or the cause is still unknown |
| `shipped…` | `landed` |
| `proposed…`, `warn` (a proposal that is not shipped) | `proposed` |
| `deferred` | `deferred` |
| `wontfix`, `not shipped…` | `dropped` |

## What the user decides

- Every `mitigated` record, one by one: read its `**Status:**` text and the recurrence note below it.
- A raw word that is not in the table: read the record, then ask.
- The `severity` and `tool` fields are not in the old trackers, so they stay empty.

## Known snags

- `trackers apply` refuses a sidecar without a mapping entry (`docs/augmentations/<tracker>.yaml has no sidecar entry`). Put `sidecar = "retire"` at the top of the mapping.
- After `cutover export`, restore every changed file outside `docs/` that code reads (it turns `[x](path)` into `[[x]]`), run the suites that name them, and commit the `docs/` files by exact names.
- A repository with its own commit guards can refuse the export. In codescout, the guard refuses the rewritten Index slug cells of `docs/trackers/issue-clusters.md` and refuses a renamed bug file that lacks a `## Class fit` section. Restore those files, and say so to the user; do not use `--no-verify`.
- A rename in `apply --json` lists the old path too. `git add --pathspec-from-file` fails on an old path that no longer exists: remove it from the staged list with `git rm --cached --ignore-unmatch`, then commit with both the old and the new path.
