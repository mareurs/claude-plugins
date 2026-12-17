# D16 stale collection

Read this when `d16_collections.py` lists a collection (it runs every sweep): what the signal
means, how to verify an entry, the gate and the fixes.

**The signal.** A collection lists when a live entry has a `status_since` (else `created`) older
than the `stale_after` of its readme (30 days when it has none). The script skips the box
`codescout`, whose collections have their own sweeps, and names on stderr a collection that
`codescout box --json` marks as a problem. A collection with no live entry is not listed: a
stream that has none belongs to `box-layout` (unused box). Age is a signal, never proof that the
work ended: an old entry may still be the open item.

**Verify an entry before you propose a verdict.** Read it (`codescout box <address> show <entry> --full`),
then check what it points at, each against the bytes:

- a bug or issue it links: the status of that file, and whether the fix commit exists;
- a commit, branch, file or symbol it names: whether it exists and says what the entry says;
- a memory topic or tracker it names: whether it still exists;
- a task with an acceptance line: whether the acceptance holds in the code today.

A claim you could not check stays in the evidence as "not verified". An entry whose linked bug is
closed is the commonest hit; a queue entry that repeats a bug it points at owns no status of its own.

## The gate

One gate per collection. Show the row (`stale 19 (>14d), oldest 24d`), a stream's `exit_when`
(prose a person judges; `every entry is terminal` holds only when no entry is live), and for each
stale entry: its age, what you checked, the result and the proposed verdict. The operator answers
per entry: `done` (the work landed, with the commit or path), `dropped` (obsolete or covered, with
the reason), `promoted` (the lesson lives elsewhere, with the target), or keep. A kept entry gets a
new `Now` line from its owner, or a `miss` `meta` entry when nobody owns it.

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
