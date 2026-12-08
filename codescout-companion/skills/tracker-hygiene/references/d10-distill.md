# D10 distill-then-archive

Read this when D10 fires on a session log: the full distill-then-archive sequence.

**D10 distill-then-archive — the session-log decay policy.** A session log's value
inverts once its work stream wraps: unpromoted content is index noise, and its
per-file F-1/W-1 numbering pollutes citation resolution. When the operator picks a log to
distill, walk this sequence — each mutation is its own Phase-4 gate. The script
`d10_extract.py` sits in the skill directory (`<skill dir>` is the "Base directory for this
skill" path printed when the skill loaded).

1. **Owner first.** Confirm with the owner that the work stream is actually wrapped
   (a `defer` in the archive gate: an idle-but-planned stream gets `defer`, which resurfaces next
   sweep). Steps 2 to 5 spend work that a `defer` throws away.
2. **Extract once.** Run `python3 <skill dir>/d10_extract.py <log.md>`. It prints one row
   per real F-N / W-N entry: id, line, status token, status tail, and `Promote-when`
   (`-` when the entry has none), then the count and high-water mark of each kind.
   Template headings and fenced examples are skipped, so the count matches the entries.
   A row with status `(none)` is an entry with no `Status` line: report it, do not guess.
   Never split the log yourself on `## F-`: that split carries the next `W-` entry along.
   To fan out, give each agent one `--range W-1..W-82` and its own table, and require one
   evidence line per row (a path:line, or a command and its result).
3. **Give every entry one verdict from these lists.** Read the status by its first token:
   `validated`, `open`, `mitigated`, `fixed-verified`, `promoted-to-bug-tracker`,
   `promoted-to-permanent-docs` and `wontfix-false-alarm` are the log's own values, and
   a free-text tail after the token is a note.
   - **Win:** `already-promoted` (cite the path and heading you read), `fired-unpromoted`
     (promote it to `docs/conventions/`, a box readme, a memory or a skill, per the win's
     own routing, then set `promoted-to-permanent-docs`), `unfired` (quote the criterion
     into the digest), `no-criterion` (no `Promote-when`: it stays in the digest as it is),
     `obsolete` (its subject is gone). A recorded promotion whose text no longer holds is a
     D11 finding, not a verdict. A criterion that counts datapoints ("after N") is
     checked against the extraction table, never by recounting the corpus by hand.
   - **Friction:** run a verify-open check against current code for each `open` one
     (distributed fixes leave entries zombie-open), then `fixed` (flip to `fixed-verified`
     with one line of evidence), `still-real` (follow [references/finding-owner.md](finding-owner.md)
     to the owner's bug home, or use the approved successor stream's log in that repository), `lesson-only`
     (a rule with no code to check: digest it, or promote it as for a win), `obsolete`,
     or `false-alarm` (`wontfix-false-alarm`, one line of evidence).
4. **Compact.** Never reduce an F-N / W-N entry to a bare row: every entry keeps
   its `## <ID> — <title>` heading in the archived file, because `link_scan` binds
   PREFIX-N to that heading and to nothing else — git history is not consulted, so
   a citation whose heading is gone resolves Dangling. Prose beneath a heading may
   be shortened. Add the outcomes digest as an ADDITIONAL reading surface at the
   top: the Index / Wins Index tables (statuses updated), one paragraph per
   promoted/rehomed entry naming its destination, and unfired Promote-when
   criteria. Verify with `link_scan`: no new dangling citation for the stem's
   tokens. The dangling check covers `[[<key>:TOKEN]]` and `[[<key>]]`
   only: a bare token there cites only an entry of its own document and is never
   dangling, and a prose `<stem>:TOKEN` is a `legacy_forms` item that never resolves, so
   grep for both.
5. **Archive through the catalog, in three steps — not two.** Use
   `archive-cadence-policy` § 3 (amended, ratified 2026-08-17), with the
   stem-citation exception below to its whole-file timestamp rule. For D3, which skips step 1,
   "the day the stream was declared wrapped in step 1" below is the date of the sweep:
   a. `doc(update, patch={status:"archived"})` — or a `supersedes` **edge**
      instead, when a successor replaced it (see `references/supersedes.md`);
   b. Choose the archive name, then `doc(move, new_rel_path=...)`:
      - **Stem-cited log:** code or any `<stem>:TOKEN` entry citation in the corpus
        (including archived documents) names the file stem. Keep the name:
        `docs/trackers/archive/<name>.md`. Before moving, record the day the stream
        was declared wrapped in step 1 with
        `doc(update, patch={extra:{archived_on:"<YYYY-MM-DD>"}})`.
        A timestamp rename breaks those citations; `link_scan` reports them as
        `CrossRepoToken`, not `dangling`, so a zero dangling count misses the break.
        On a derived-index checkout they are `legacy_forms` items with
        `form: "stem_token"`, renamed or not: look for the stem in their `raw`.
      - **Uncited log:** `docs/trackers/archive/<name>-<YYYY-MM-DD>.md`, the date
        being the day the stream was declared wrapped in step 1. The timestamp
        records when it wrapped and separates repeated wraps on different dates.
        `doc(move)` fails if the destination exists; check it before moving.
      - **Recheck after step 3 and immediately before the move.** Promotions can
        write new `<stem>:TOKEN` citations after the initial dossier. Choose from
        the current corpus, not the dossier's earlier naming decision.
      - **If the stable destination already exists, stop and ask the owner.** Do
        not invent a suffix: it changes the cited stem again. Do not overwrite the
        existing archive or merge distinct entry namespaces to avoid the collision.
      (A ledger's **entry-level** archive companion also keeps a stable name,
      without a timestamp. Check it exists before creating one, or the namespace
      forks into ambiguous tokens.)
   c. **Repoint citations of the old path AND the old 16-hex id — and, if the name
      changed, the old file stem (`<old-stem>:TOKEN`) — in the same commit**. For a D8 move,
      read `docs/issues/archive/` in place of `docs/trackers/archive/**` in this step.
      Verify with `git grep -F '<old path>'` (no hit outside `docs/trackers/archive/**`)
      beside the control `git grep -F '<new path>'` (must hit): `audit_doc_refs` reports a
      moved path cited under `docs/trackers/**` at `Med`, so `--fail-on high` passes with
      the citation still stale. Also run a
      `link_scan` report with no `CrossRepoToken` whose qualifier is the old stem (on a
      derived-index checkout, no `legacy_forms` item with `form: "stem_token"` whose
      `raw` starts with the old stem).
      Read all relevant findings if the report is truncated; a cut list cannot
      establish absence.
      `link_scan(write=true)` does not do this — markdown citations are not catalog
      edges, and a derived-index checkout refuses it. A sweep measured the cost of
      skipping it: 24 moves broke 8 path
      references across 7 live surfaces, none caught by `link_scan`, one failing CI on
      a release tip. Leave `docs/trackers/archive/**` and superseded session-log
      rounds alone — those are historical snapshots, and `archive_drop` exists so a
      retired document citing a moved path does not gate.
      When a move removes a surface, repair the **pointers** (prose that tells a reader to
      consult it) and leave the **records** (prose that narrates what happened): deleting a
      record falsifies the evidence that the surface existed. Then stat every path your own
      edit names, because a repair can add a dangling one.

Evidence base: TMR-6 in codescout's tracker-management redesign ledger
(2026-07-17 survey: session logs were the dominant zombie-active class in all three
surveyed repos; 6/13 codescout session logs untouched 4–5 weeks yet `active`).
