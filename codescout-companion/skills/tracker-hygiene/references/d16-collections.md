# D16 stale collection

Read this when `d16_collections.py` lists a collection (it runs every sweep): what the signal
means, how to verify an entry, the gate and the fixes.

**The signal.** A collection lists when a live entry has a `status_since` (else `created`) older
than the `stale_after` of its readme (30 days when it has none). The script skips the box
`codescout`, whose collections have their own sweeps, except `codescout/recon` (its open lessons are
not counted). It names on stderr a collection that `codescout box --json` marks as a problem. A collection with no live entry is not listed: a
stream that has none belongs to `box-layout` (unused box). Age is a signal, never proof that the
work ended: an old entry may still be the open item.

**Verify an entry before you propose a verdict.** Read it (`codescout box <address> show <entry> --full`),
then check what it points at, each against the bytes:

- a bug or issue it links: the status of that file, and whether the fix commit exists;
- a commit, branch, file or symbol it names: whether it exists and says what the entry says;
- a memory topic or tracker it names: whether it still exists;
- a task with an acceptance line: whether the acceptance holds in the code today.

**An entry about a machine: find its host first.** A profile list, a container name, an installed
version or a path in the home folder is true on the host where it was measured. Compare what the
entry says (hostname, kernel, GPU, container names) with this machine, and read what the repository
says about its hosts (`docker-compose.yml`, `.env`, a memory topic). When it is another host, or you
cannot tell, the verdict is keep, "not verifiable here": a different value on this machine is no
evidence. An entry that does not name its host gets a `Now` line that does, once you know it.

A claim you could not check stays in the evidence as "not verified". An entry whose linked bug is
closed is the commonest hit; a queue entry that repeats a bug it points at owns no status of its own.

## The gate

One gate per collection. Show the row (`stale 19 (>14d), oldest 24d`), a stream's `exit_when`
(prose a person judges; `every entry is terminal` holds only when no entry is live), and for each
stale entry: its age, what you checked, the result and the proposed verdict. The operator answers
per entry: `done` (the work landed, with the commit or path), `dropped` (obsolete or covered, with
the reason), `promoted` (the lesson lives elsewhere, with the target), or keep. A kept entry gets a
new `Now` line from its owner, or, when nobody owns it, a line in the sweep entry.

## Apply

- `codescout box <address> close <entry> done|dropped|promoted --text reason -`. The reason names
  the evidence. The statuses are the ones the readme declares terminal.
- `codescout box <address> promote <entry> --to <box>/<collection> [--<field> V]` moves an entry. The
  target may require a field, such as `--severity low` for `quality/frictions`; the refusal names it
  and writes nothing.
- `codescout box <address> end` for a stream whose `exit_when` holds. It refuses a ledger and a box
  of several collections.
- `close` and `promote` commit nothing. Run the git line each prints, by exact path. A pathspec
  commit also needs the files staged (`git add -- <paths>` first).
- `close … promoted` writes no `**Promoted to:**` line. Add it to the entry, then run
  `codescout box <address> check`: it reports a promoted entry that lacks the line.

## Many stale entries in one collection

Above about 15 entries, use one table and one gate instead of a question per entry:

1. Read each entry whole and look for its rule in the places an agent reads: the code, a test, the
   memories, `CLAUDE.md`, a box readme, a skill. For a large box, give parts of the list to
   read-only subagents and check their rows yourself in step 3.
2. Write one tab-separated line per entry: key, status, where, reason. `where` is the evidence as
   `path:line` or `[[key]]`. Three findings end an entry: its rule is written elsewhere, its work has
   ended, or it is a general habit that names nothing of the repository. A rule that is specific to
   the repository, true in the code today and written nowhere is worth keeping: file it first (in a
   recon box as one `lesson` for all the entries that taught it) and cite its key. Something that is
   still wrong becomes a bug entry first.
3. `python3 <skill dir>/box_triage.py <repo> <address> <table>` prints the text behind each `where`
   and writes nothing. Correct every row whose text does not hold the rule.
4. Show the operator the counts, the lessons and the bugs. After the answer, run it again with
   `--apply`, then the commit command that it prints.

## The session-start line

The sweep is due every 30 days, but a collection can go stale sooner. `hooks/session-start.mjs`
therefore says so between sweeps: `TRACKER HYGIENE: N running collections hold entries past their
stale_after (…)`. The detector takes about 3 s, so the hook only reads a cache. The detached helper
`hooks/d16-refresh.mjs` runs `d16_collections.py` at most once a day and writes the rows to
`$XDG_STATE_HOME/codescout/hygiene/<hash of the repository root>.json`; a session that starts
before the first run sees nothing. The line stays silent for 7 days after a sweep (its kept entries
are known), ignores a cache older than 7 days, and gives way to the overdue line when the sweep is
due.
