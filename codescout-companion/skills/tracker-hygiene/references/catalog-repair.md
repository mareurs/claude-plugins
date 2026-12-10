# Repairing the librarian catalog before a sweep

Read this when the Precondition check fires (why the sweep is invalid on an unbuilt catalog, and the ordered repair), before you trust a doctor count (§ Reading the doctor), and before you compare `counts.dangling` across sweeps (§ Comparing `counts.dangling` across sweeps).

### Reading the doctor

- A check listed in doctor's `summary.not_run` did not run on the checkout it names, so its
  `by_check` count covers the other checkouts only (`summary.served` gives the store each
  checkout was read from).
- `link_scan` derives its edges from the files and has no `edges_missing`.
- After a deletion or a move in this session, run `librarian(action="reindex")` before you read
  doctor's `missing_file` rows, and report each `vanished_kept_ids` row of the reindex answer:
  the reindex keeps that row and the doctor counts it every time.

### Why the sweep is invalid until then

Two reasons, both measured on codescout 2026-08-28 after pulling 437 commits onto a
laptop that had never built the project.

**1. D9's signal is inverted, not merely noisy.** The `doc` tool's `list_stale` action
enumerates only artifacts that *have* an augmentation. Mid-repair, with 19 trackers
carrying none at all, it returned exactly **two** — the two that had just been
correctly restored, each with `last_refreshed_at: null`, `refresh_count: 0`,
`age_hours: null`. So D9 fires on the healthiest trackers in the corpus and is blind
to every broken one. Acting on it would propose refreshing the only two that need
nothing, while 19 genuinely-empty augmentations generate no finding at all.

`age_hours: null` is the tell: those artifacts are not stale-by-age, they have
*never been refreshed*. Treat a `list_stale` hit with a null age as a
never-augmented-here signal, not a staleness one.

**2. The box is in git; the catalog is not.** Phase 2 records `link_scan`'s
`counts.dangling` into the sweep entry, and treats a jump
versus the previous sweep as worth a `meta` entry. On the unrepaired laptop those read
**697 missing and 597 dangling** — numbers that describe a machine with no catalog,
not a corpus that decayed. Writing them into the sweep entry commits a
machine-local artifact into a repo-wide record, where it becomes a permanent false
baseline that every other checkout inherits and that the next sweep will "improve"
against.

D1 and D4 fail the same way for the same reason: an artifact with no catalog row is
indistinguishable from one whose row drifted.

### Repairing it

Ordered, because later steps read what earlier ones write:

1. `librarian(action="reindex")` — rows first; every `doc(find)` before this
   returns a confidently wrong empty set. `reindex` refuses when no target has opted in to
   the derived index.
2. `run_command("codescout index --verify")`, then repair memories server-side (for codescout:
   `codescout migrate-memories --in-place`). Check `skipped` in the result.
3. `run_command("codescout index")` — run it in the background; poll `run_command("codescout index --status")`. If it exits 2 because the root is past the size guard, show the user the scope it printed, and re-run with `-y` only when they agree.
4. Restore augmentations. No automated path exists: augmentation is the one artifact
   state with no on-disk form, so `expects_augmentation: true` records *that* one
   should exist and nothing records *what*.

**On step 4, two rules that decide whether the result is trustworthy:**

- **Mine the archive for quoted live calls before deriving anything from body prose.**
  Bug files quote the original calls verbatim, so they are the repo's accidental
  augmentation-shape store. On codescout this recovered an `entry_collection` name
  that prose would have gotten wrong, and a whole row field the body never mentions.
  Grep the artifact's id across `docs/issues/archive/` and read every hit showing an
  `doc(action="augment")` / `append_entry` / `update_entry` call or a `changed_fields`
  echo.
- **A field whose values are unrecoverable goes in the schema with no row carrying
  it,** stated in your report and in the augmentation `prompt`. Never fabricate to
  fill a column.

And do not read a prior restore as a checklist: codescout's archived restore recorded
10 rows for a tracker that had since grown to **30**. Re-derive the count from the
body every time.

**`index(verify)` and `index(status)` answer different questions.** `status` reports
freshness (`git_sync.behind_commits`); `verify` reports coverage. They genuinely
disagree — post-build the laptop showed `up_to_date, behind_commits: 0` *and*
`verdict: "incomplete"` with four eligible files unindexed. Check `verify` before
declaring the index repaired.

Verify the whole repair the same way: `doctor` shows
`augmentation_declared_but_absent: 0`, `link_scan` is at its fixpoint, and an
`entry_filter` query the project's own docs prescribe actually returns rows.

*(codescout's full write-up, with the measured numbers:
`codescout:docs/conventions/cross-machine-catalog-resume.md`.)*

### Comparing `counts.dangling` across sweeps

Phase 2 records `link_scan`'s `counts.dangling` in each sweep entry. The derived-index scanner
and the catalog scanner count different populations. Both count a 16-hex id that a non-empty
old catalog does not hold (`counts.dangling_dead_ids` gives the derived share; on codescout
2026-11-21, 439 of 457). The catalog scanner also counts a bare token whose prefix is known and
that no document defines, and, with an empty catalog, every 16-hex id; the derived report counts
neither. So **never compare the count across a sweep taken before the repository opted in to the
derived index and one taken after**; note in each sweep entry which side of the opt-in it was
taken on.

### Phase 2 citation graph

`librarian(action="link_scan")` (report mode): record `counts.dangling`
(a jump since the last sweep is worth a `meta`). A derived-index checkout has no
`counts.edges_missing` and refuses `write=true`. Never compare the count across the opt-in to
the derived index (section "Comparing `counts.dangling` across sweeps" above); note each sweep's side.
