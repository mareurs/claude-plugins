# Make the hygiene box, and retire the old flat log

Read this when `codescout box hygiene list` answers `NOT SHOWN` or `NOT DONE`, or when
`docs/trackers/tracker-hygiene-log.md` exists.

## Make the box

1. **`NOT DONE … box migrate`:** the box exists in an old form. Run the dry run `codescout box migrate`,
   show it to the operator, and on their word run it with `--apply`. Do not make the collection by
   another route.
2. **Ignore line.** Run `git diff -- .gitignore`: when it holds changes other than the line
   `/.codescout/derived.db*`, stop and tell the operator. Otherwise make sure the file holds that line
   and commit it by name when it changed.
3. **Box.** Run this and the two commit lines it prints. `<skill dir>` is the "Base directory for this
   skill" path printed when the skill loaded.

   ```bash
   codescout box new <skill dir>/hygiene-box --title "Tracker hygiene sweeps"
   ```

## Retire `docs/trackers/tracker-hygiene-log.md`

The log is archived whole, never converted: the box has no kind for its `HY-N` notes, which are
about the skill, and its sweeps are history.

1. **The name.** Choose the archive name now, by `references/d10-distill.md` step 5. When a live file
   cites the log as `tracker-hygiene-log:HY-N` (`git grep`), keep the file name. Every note filed below
   cites the archive path.
2. **The notes.** Check each `HY-N` that is not promoted, fixed or closed against the skill text and
   scripts of today. Show the operator one table: the id, its one-line title, and `still true` with the
   repository that can fix it, or the reason it no longer holds. File each one that is still true by
   `references/finding-owner.md`: the skill's own text and scripts belong to `claude-plugins`, a fault of a
   codescout tool to codescout.
3. **The state.** Run the sweep. It takes its trust table from `## Detector trust state` of the log
   (no row for a detector: `individual`, 0), and its `sweep` entry holds the table and the due date
   from then on.
4. **The file.** Archive it when the `sweep` entry exists and no note waits for a filing: after a refused
   or deferred one the log stays active, and the sweep entry names the note. Repair the citations by
   step 5c of `references/d10-distill.md`. The `HY-N` headings stay readable in the archive.
