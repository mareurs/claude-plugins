# Move the old patterns tracker into the recon box

Read this only when `docs/trackers/reconnaissance-patterns.md` exists in the repository. Its `R-N` records become `friction` entries of the recon box. One run of the loop of skill `codescout-companion:migrating-trackers` does the move; this part gives the order and the mapping.

## Order

0. **Layout plan.** Before step 1, load `codescout-companion:migrating-trackers` and run its Step 0.5 (hygiene sweep and box-layout plan). Stop when this tracker's plan row is `archive` or `no-box`: the migration skill refuses it, naming the row; make no box. When the plan row's target is a box and that box exists already (box-layout made it for a `new:` row), skip step 3 and go on.
1. **Ignore line.** If `.gitignore` lacks `/.codescout/derived.db*`, add it and commit that file alone, before `box new`. Core refuses `box new` without it.
2. **Linked worktree.** Do the move in the main checkout, never in a linked worktree under the system temp directory (core refuses one there).
3. **Box.** If `codescout box` does not list `recon`, make it from the template: `codescout box new <skill dir>/recon-box codescout/recon --title "Reconnaissance log"`. Run the two commit lines it prints. `<skill dir>` is the "Base directory for this skill" path. If a recon collection exists already (made from `worklog`, no `lesson` kind, no `lessons` or `check` verb; in some repositories it sits in the `runtime` box), the mapping `[target]` names that box and collection with `existing = true`. Adding `lesson` to it is a separate step for the user to decide: edit its readme and copy `<skill dir>/recon-box/scripts/`.
4. **Inventory and mapping.** Follow the loop of `migrating-trackers` from Step 2. Draft the mapping below, show the one screen, and wait for the user.
5. **Apply, check, review, commit.** Steps 5 to 8 of the loop. `check` before the commit, never after.

## Mapping draft

```toml
entry_kind = "friction"
status_source = { constant = "open" }

[[sources]]
path = "docs/trackers/reconnaissance-patterns.md"
kind = "file"

[target]
box = "recon"
collection = "recon"
lifetime = "stream"
existing = true
```

- `entry_kind` holds one value for all records, so every `R-N` becomes a `friction`. A record that is really a lesson stays a friction until someone promotes it. Do not guess.
- `[[sections]]` takes one block per non-record section (the header, the legend, the index, the template). Use `to = "drop"` for text that the box readme or the template already says, and `to = "readme"` for text that matters. Take the `start` lines from the inventory, never from memory.
- `[code_mentions]`: classify each file the inventory lists. A comment that cites an `R-N` is `comment`, a test fixture is `fixture`, code that parses the tracker is `reader`. A `reader` blocks the move until the reader changes.

## The one decision for the user

Records that the tracker marks as promoted (a rule that moved into a skill or `CLAUDE.md`): the box needs `promoted` plus a `**Promoted to:**` line, and `entry_kind` cannot write that line. Ask whether to set `[overrides.R-N] status = "promoted"` for them and accept that core `check` reports "promoted without a target" for each, or to leave them `open` and close them later with `codescout box recon promote`. The first run on a real repository took the first choice.

## Known snags

- A binary older than codescout `d17625de5` makes `trackers check` block on a `scripts/` folder of an existing collection ("the plan writes no entry there"): show the item; the box is sound (`codescout box recon check`).
- `apply` refuses with "has an uncommitted change, and this plan does not write or delete it" while the box's `scripts/` is uncommitted: commit the paths `box new` printed before `apply`.

- A `summary` in a template readme is one line, at most 100 characters, with no `: `.
- `apply` reads the sources at `HEAD`: commit the `.gitignore` line first, and never stage the mapping (it lives in the git directory).
- An entry key is `<date>-<slug of the title>` and is unique across the repository, not per collection. `apply` refuses a record whose key another box holds (`Set overrides.R-N.slug`), after the proposal screen. Add `[overrides."R-N"] slug = "r-n-<title slug>"` to the mapping, or dry-run `apply` in a scratch worktree first to see the refusal before the user approves.
- `apply` rewrites `[[<old-key>]]` citations in every document that cites them, `CLAUDE.md` included. List them at review with `jq -r '.written[]' <apply.json>` outside the new folder, and flag a file that code reads (`edited_code_read`). Restoring such a file after `cutover export` does not stop `apply` from editing it again.
- The migration itself (`trackers inventory | apply | check`) calls no box verb, so it runs while the box verbs refuse with `box migrate`; only `box recon close|promote|add` stay blocked.
- Expect most old open records to be stale on day one. A `codescout box recon close <entry> dropped --text reason -` clears one.
