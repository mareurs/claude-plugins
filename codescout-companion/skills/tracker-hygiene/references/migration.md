# Move the old hygiene log into the hygiene box

Read this only when `docs/trackers/tracker-hygiene-log.md` exists in the repository. Its `HY-N` records are observations about the skill, so they become `meta` entries of the hygiene box. The sweeps that the old log holds as `## Sweep <date>` sections are not records; the decisions below say what happens to them. Run the loop of `codescout-companion:migrating-trackers` from Step 2 for this tracker.

## Order

0. **Layout plan.** The migration skill skips its Step 0.5 for this tracker; go straight to step 1.
1. **Ignore line.** If `.gitignore` lacks `/.codescout/derived.db*`, run `git diff -- .gitignore` first: when it holds other changes, stop and tell the operator. Otherwise add the line and commit that file alone, before `box new`.
2. **Worktree.** Test in a worktree that is not under the system temp directory. `cutover export` rewrites many files in a large repository.
3. **Box.** If `codescout box` does not list `hygiene`, run `codescout box new <skill dir>/hygiene-box codescout/hygiene --title "Tracker hygiene sweeps"` and the two commit lines it prints. `<skill dir>` is the "Base directory for this skill" path. When `codescout box` answers `NOT DONE … box migrate`, run the dry run `codescout box migrate`, show it to the user, and on the user's word run it with `--apply`; never make the collection by another route, it would lose the template (the readme, the `next_sweep_due` field, the verb `check`). If the collection exists already (made from `worklog`, in the `runtime` box in some repositories), the mapping `[target]` names it with `existing = true`; copy `<skill dir>/hygiene-box/scripts/` into it, so that `codescout box hygiene check` runs the verb.
4. **Inventory and mapping.** Draft the mapping below, show the one screen, wait for the user.
5. **Cutover.** `apply` refuses until the identity cutover is committed. Follow Step 0.4 of `migrating-trackers`: `cutover plan`, show it, `cutover export` on the user's word.
6. **Apply, check, review, commit** (Steps 5 to 8 of the loop). `check` before the commit, never after.

## Mapping draft

```toml
sidecar = "retire"
entry_kind = "meta"
status_source = "body_label"
status_none = "open"

[[sources]]
path = "docs/trackers/tracker-hygiene-log.md"
kind = "file"

[target]
box = "hygiene"
collection = "hygiene"
lifetime = "stream"
existing = true
```

- `[status_map]`: one line per raw word of the inventory. `open` and `proposal filed below` → `open`. A word that says fixed or closed (`fixed-verified…`) → `done`. A word that says promoted → `promoted`, and the entry then needs a `**Promoted to:**` line. A `done` entry needs `[overrides."HY-N"] closed = "YYYY-MM-DD"`: the planner derives `closed` from the commit date of the record's last change (the migration day when the log was last committed that day), and a date in the record text is not read. Set the `created` date, or the date the text names, never the day of the migration.
- `[[sections]]`: one block per section the inventory lists that is not an `HY-N` record: the title, `## Detector trust state`, each `## Sweep <date>` with its `###` parts, and the template. Take every `start` from the inventory.
- `[code_mentions]`: a comment that cites an `HY-N` is `comment`; a patch or fixture file is `fixture`; code that parses the log is `reader` and blocks the move.

## What the user decides

- **Each `## Sweep <date>` section.** The box has no kind to receive it through `entry_kind` (one value for the whole file). `to = "drop"` keeps the text in git (the commit that deletes the log); `to = "readme"` copies it, and the readme body must stay under 2000 bytes, so this fits no sweep. Recommend `drop` and one hand-filed `sweep` entry (`references/tracker-hygiene-log-template.md`) after the move.
- **`## Detector trust state`.** The skill reads the trust table of the newest `sweep` entry; with no such entry it starts from the all-`individual` table, so the earned `batch` graduation is lost. Copy the table into the first `sweep` entry, or accept the reset.
- **The due date.** The old log keeps `next-sweep-due:` in its frontmatter. The SessionStart hook reads the greatest `next_sweep_due` of the box entries; the first `sweep` entry sets it.

## Known snags

- A binary older than codescout `d17625de5` makes `trackers check` block on the box's own `scripts/` ("the plan writes no entry there"): show the item; the box is sound (`codescout box hygiene check`).
- `apply` refuses with "has an uncommitted change, and this plan does not write or delete it" while the box's `scripts/` is uncommitted: commit the paths `box new` printed before `apply`.
- `trackers apply` refuses a sidecar without a mapping entry. Put `sidecar = "retire"` at the top of the mapping.
- After `cutover export`, restore every changed file outside `docs/` that code reads (it turns `[x](path)` into `[[x]]`), run the suites that name them, and commit the `docs/` files by exact names.
- A repository with its own commit guards can refuse the export (codescout refuses the Index of `issue-clusters.md` and renamed bug files without `## Class fit`). Restore those files; do not use `--no-verify`.
- A rename in `apply --json` lists the old path too. `git add --pathspec-from-file` fails on an old path that no longer exists: remove it with `git rm --cached --ignore-unmatch`, then commit with both paths.
- The log is large (2,600 lines in codescout). Query the inventory with `jq`, never read it whole.
