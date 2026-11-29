# Move the old audit log into the prompt-hamsa box

Read this only when `docs/trackers/prompt-hamsa-audit-log.md` exists in the repository. Its `A-N` records become `audit` entries of the box `prompt-hamsa`. Run the loop of `codescout-companion:migrating-trackers` from Step 2 for this tracker.

## Order

0. **Layout plan.** Before step 1, load `codescout-companion:migrating-trackers` and run its Step 0.5 (hygiene sweep and box-layout plan). Stop when this tracker's plan row is `archive` or `no-box`: the migration skill refuses it, naming the row; make no box. When the plan row's target is a box and that box exists already (box-layout made it for a `new:` row), skip step 3 and go on.
1. **Ignore line.** If `.gitignore` lacks `/.codescout/derived.db*`, add it and commit that file alone, before `box new`.
2. **Worktree.** Do the move in a worktree that is not under the system temp directory. A shared checkout may hold other sessions' work, and `cutover export` rewrites files.
3. **Box.** If `codescout box` does not list `prompt-hamsa`, run `codescout box new <skill dir>/box prompt-hamsa --title "Prompt Hamsa audits"` and the commit lines it prints. `<skill dir>` is the "Base directory for this skill" path.
4. **Inventory and mapping.** Draft the mapping below, show the one screen, wait for the user.
5. **Cutover.** If `apply` refuses with "the identity cutover still has catalog facts", follow Step 0.4 of `migrating-trackers`. If it refuses with "the old catalog on this machine has no rows for this repository", ask the user whether the repository ever had rows; only on a "no", add `--no-old-catalog`.
6. **Apply, check, review, commit** (Steps 5 to 8 of the loop). `check` before the commit, never after.

## Mapping draft

```toml
entry_kind = "audit"
status_source = { constant = "open" }

[[sources]]
path = "docs/trackers/prompt-hamsa-audit-log.md"
kind = "file"

[target]
box = "prompt-hamsa"
collection = "prompt-hamsa"
lifetime = "ledger"
existing = true
```

- The old log keeps the result of an audit in a body line, `- **Outcome:** **HELD**`, not in a `**Status:**` line, so the inventory reports no status for any record. Set one override per record: `[overrides.A-N] status = "held"`, `"partial"`, `"failed"` or `"unobserved"` from the `**Outcome:**` line, or leave the record `open` when the outcome is empty. Read each outcome; do not guess from the first word.
- `[[sections]]`: one `to = "drop"` block each for the blank lead-in, the title and the template section. Take the `start` lines from the inventory.
- `[code_mentions]`: classify each file the inventory lists (`comment`, `fixture` or `reader`).

## What the user decides

- Each outcome that is not a clean `HELD` or `FAILED` (a `PARTIAL` that names which half held, an outcome with a caveat): the status word, and whether the caveat stays in the entry text (it does; text is never retyped).
- Whether the repository ever had rows in the old catalog (Step 5).

## Known snags

- The dates of an entry come from `git blame` of the source lines, so a record that was never committed gets the day of the move.
- A rename in `apply --json` lists the old path too: `git add --pathspec-from-file` fails on a path that no longer exists. Remove it with `git rm --cached --ignore-unmatch`, and commit with both the old and the new path.
- After `cutover export`, restore every changed file outside `docs/` that code reads (it turns `[x](path)` into `[[x]]`), run the suites that name them, and commit the `docs/` files by exact names. A repository with its own commit guards can refuse the export: restore the files that the guard names and do not use `--no-verify`.
- A tested run on a copy of this log (2 records, `A-1` held, `A-2` partial): `apply` wrote two entries and deleted the log, and `check` was clean.
