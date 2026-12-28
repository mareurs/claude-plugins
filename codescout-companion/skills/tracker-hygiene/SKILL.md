---
name: tracker-hygiene
description: Use when asked to run a tracker hygiene sweep, audit tracker or memory staleness or drift, clean up docs/trackers, before backlog triage or any "what's open?" report, or when the SessionStart banner says a tracker hygiene sweep is overdue. Interactive — every finding is human-gated; approved fixes apply via the librarian; each sweep adds an entry to the project's hygiene box. Also use when docs/trackers/tracker-hygiene-log.md exists and must be retired.
---

# /codescout-companion:tracker-hygiene

Drift is a **disagreement between three states** the project already holds: the **convention** (its
dialect: vocabularies, archive folder, index form), the **declared** (index rows, frontmatter
`status:`) and the **observed** (git, the directory, the librarian catalog). This skill diffs them
and a human gates every fix.

`doc(...)` and `librarian(...)` below are shell calls: `codescout call doc '<json>'` and
`codescout call librarian '<json>'`.

## When to Use

- Explicitly invoked, or the SessionStart banner says a sweep is overdue or running collections hold stale entries.
- Before backlog triage or any "what's open?" report, or when corpus-level drift appears (orphaned trackers, broken index rows).

Not for: a mid-task edit of one tracker, or a single-bug archive move (do that move alone, with no
gate, inventory or sweep entry). `docs/superpowers/` and `docs/plans/` are never swept.

## Precondition — is this catalog even this machine's?

**A gate before Phase 1.** The librarian catalog is machine-local: on a checkout not
indexed on this host every detector reports the machine, not the corpus.

- `librarian(action="doctor")`: when `summary.by_check.augmentation_declared_but_absent > 0`,
  **STOP**, repair, then sweep (`references/catalog-repair.md`). Before trusting a count
  (`summary.not_run`, `missing_file` after a move or deletion in this session), read § Reading the
  doctor of that reference. Keep the answer: D7 reads it.
- `codescout index --verify`: `memories.missing_count > 0` does not stop the sweep (no detector reads
  the memory index; D13 reads topic files): repair it by step 2 of that reference and go on.

## The loop — five phases

### Phase 1 — Learn

Read the convention surfaces: a tracker index, a conventions doc (`docs/trackers/CONVENTIONS.md`),
an archive policy (`docs/trackers/archive-cadence-policy.md` or equivalent) and the box readmes
(`codescout box <address>` prints a box's statuses, fields and rules; a typed collection's card
prints its type and natural verbs). The index is any
file that maps the trackers: `README.md` or `INDEX.md` of `docs/trackers/`, `docs/TAXONOMY.md`, or a
tracker table in `CLAUDE.md` or `AGENTS.md`.
Extract the archive directory, the status vocabularies, the staleness threshold N (default
**45 days**), and from one existing index row the form it cites a file in (path, link or bare stem).

No index: say so and run the **thin sweep** (every detector but D1 and D5, which read the
index). No conventions doc: propose a conventions bootstrap as a finding.

If `codescout box hygiene list` answers `NOT SHOWN` or `NOT DONE`, or
`docs/trackers/tracker-hygiene-log.md` exists, read `references/migration.md` first: it makes the box
and retires the old log.

### Phase 2 — Inventory

All shell via `run_command`; never pipe unbounded output. The file detectors cover the flat
files of `docs/trackers/` and `docs/issues/` and their archive dirs, never `docs/boxes/`.

- **Files:** `python3 <skill dir>/../box-layout/layout_inventory.py <repo> --json`
  (`--stale-days N` for another N): per flat file `shape`, `records`, `bytes`, `status`, `days_idle`,
  `readers` (repository files and installed skills that name it), `archive` (`idle-no-reader`,
  `terminal-status` or null) and `defects`. Archive dirs: `git ls-files`.
- **Boxes:** for each collection of `codescout box --json`, run `codescout box <address> check` by its `address` (`<box>/<collection>`) and relay
  its findings as printed, the `scripts_index` gap included; never re-derive them. Unused, misused and redundant boxes
  belong to the `box-layout` skill.
- **Running collections:** `python3 <skill dir>/d16_collections.py <repo>`: live entries older than their collection's `stale_after`.
- **Catalog:** `doc(action="find", kind="tracker", include_archived=true)`: rows whose `status`
  or `rel_path` disagree with disk. A tracker outside `docs/trackers/` is a separate observation,
  not D1. Exclude `docs/issues/` from this cross-check (a bug file may carry `kind: tracker`).
- **Citation graph:** `references/catalog-repair.md`, § Phase 2 citation graph.
- **Declared:** the index rows (links, claimed status) and each tracker's frontmatter `status:`.
- **D13/D14:** `references/memory-drift.md` and `references/instruction-drift.md`.
- **Layout:** `codescout box check --json`: relay `layout_notes` as printed; the move belongs to `box-layout`.

### Phase 3 — Diff (the detectors)

Each finding is `(detector, evidence pair, proposed fix, confidence)`; the evidence pair names
both sides: *"declared X; observed Y"*.

| ID | Name | Fires when | Proposed fix | Confidence |
|---|---|---|---|---|
| **D1** | index-drift | Live file absent from the index, or index row points at a missing/moved file. An untracked or ignored file is no finding | add or repoint the row; gate the placement (which cluster/section), not just the add | high |
| **D2** | terminal-not-archived | Frontmatter `archived`/`superseded` but file in live dir; or file in archive dir with `status: active` | a move to the archive joins the archive batch; the other way `doc(update, patch={status:...})`; a tracker superseded *by a successor* gets a `supersedes` edge instead (`references/supersedes.md`) | high |
| **D3** | stale-active | A tracker row with `archive` `idle-no-reader`: no work in N days (a commit over many trackers is no work), no live reader | joins the archive batch, archived whole under the name rule of `references/d10-distill.md` step 5 | medium |
| **D4** | frontmatter-catalog-mismatch | Catalog row disagrees with file frontmatter, or file has no catalog row / no `kind:` | reconcile via `doc(update)`; `librarian(action="reindex")` for orphans. When a script writes the file (`git grep` its name), repair the script: its next run removes a hand edit. No `kind:` line while the catalog row holds the right kind is no finding: a ledger refuses that edit | high |
| **D5** | canonical-conflict | Two live trackers claim one topic (tag/topic overlap + index cluster), or a child restates its canonical's status | judgment call — merge, link, or bless the fork | low |
| **D7** | entry-defect | The doctor's `violations` hold a row of `entry_defined_twice`, `validity_unparseable`, `cited_prefix_with_no_definer` or `entry_conditional_past_due` outside the folders never swept, or an inventory row has `defects` | read the lines it names first: a prefix can be prose (`GPT-4`) and is then no finding. Renumber the entry nobody cites, repair the `Valid` line, define or qualify the prefix; for a condition, find out whether it came true and bring that evidence and the citers. `line N`: a heading or field glued to the text before it: split the line. `uncommitted`: ask whose edit it is, and leave the file out of the sweep until it is committed | high for the first two; low otherwise |
| **D8** | bug-file discipline | An inventory row of a bug file with `archive` `terminal-status` (`fixed`, `closed`, `wontfix` and kin) | joins the archive batch; moves to `docs/issues/archive/` with its status and name unchanged, so only step 5c (citation repair) of `references/d10-distill.md` applies. A bug file with `status: template` is never archived | high |
| **D10** | session-log-decay | A `session-log` row idle 21 days with no reader (`archive` `idle-no-reader`), or one D12 fires on | joins the archive batch, archived whole; distill-then-archive (`references/d10-distill.md`) only for a log the operator picks there | medium; low for a distill |
| **D11** | promotion-pointer drift | An **active** entry claims, in a field or in prose, a promotion that does not hold at the target: no destination named, a destination heading absent, or a destination text that no longer carries the claim | **repoint** / **absorbed** / **retire**; never a blanket relink, never a `Status:` downgrade (`references/d11-promotion.md`) | high for "heading absent"; **low by design** otherwise |
| **D12** | oversized-tracker | A live tracker with `bytes` ≥ 150000 or `records` ≥ 300. `records` null means no id headings, not an empty file | **ask the owner**: distill-then-archive (D10 procedure) or rotate to a successor; a rendered snapshot of catalog params (`expects_augmentation`) rotates through `doc`, never by hand | low, by design |
| **D13** | memory-drift | Anchor drift, dead refs, idle research, overlap or a ledger-like topic | `references/memory-drift.md` | low or medium |
| **D14** | instruction-surface drift | Rule overlap, stale pointers or channel budget drift | `references/instruction-drift.md` | per evidence |
| **D15** | layout-note | `layout_notes` of `codescout box check --json` holds a note that is not known | `references/layout-notes.md` | high |
| **D16** | stale-collection | A live entry of a running collection is older than its `stale_after` (a row of `d16_collections.py`) | verify each entry against live code/state first, then present the verified evidence pair to close it, end the stream or keep it; never close on age alone (`references/d16-collections.md`) | low, by design |

Do not improvise a detector during a sweep: a drift outside this table is a note about the skill
(Phase 5).

D3 takes the rows that are not `session-log`, D10 the `session-log` rows; a live file already
`archived` or `superseded` is D2's only. Read the `references/` file a row names before acting on
its finding; D11, D13, D14, D15 and D16 run every sweep.

### Phase 4 — Triage (interactive)

Nothing is edited before its verdict.

**Look once for a reason first.** A repository can keep a state on purpose. Before you show the
findings, read the tracker index once and run one `git grep` (an `-e` for each check, file or entry
id) over tests, scripts and hooks; for the archive batch, `readers` is that search. What you find
goes on the evidence line; the operator still decides.

**The archive batch comes first.** Every file that a fix would move to an archive folder (D2, D3,
D8, D10) forms one gate from the first sweep on: a batch by design, outside trust graduation. One
screen lists each file, its reason and its open entries. An approval given before the open entries
were on the screen does not count. Open entries are
the records of `codescout trackers inventory <path> --json` whose `raw_status` is not terminal
(`fixed*`, `closed`, `wontfix*`, `resolved`, `done`, `superseded`, `promoted-to-*`), or for a
session log the rows of `python3 <skill dir>/d10_extract.py <log.md>`. A D8 bug file has no open
entries: skip its inventory call.
Per file: **archive** (the default), **reject** (one-line reason), **defer**, or for a session
log **distill**. For a file approved for archive, each open entry is **real** or **stale**, and
each `real` entry is filed in the bug home before its file moves. Use
`references/finding-owner.md` to resolve its owner, search for duplicates and gate any foreign
write. A rejected or deferred file has neither.

**The other detectors.** Read the trust table of the newest `sweep`:
`codescout box hygiene list --all` (a `sweep` is filed `done`; the plain list hides it), then
`codescout box hygiene show <newest key> --full`; with none, the starting table of the
template. In `individual` mode (the default) each finding is its own `AskUserQuestion`: evidence
pair, fix, detector. Findings of one fix shape (many D1 "add index row") may share a gate with a
per-item verdict except for D5, D13 or differing fixes. `batch` uses one gate with per-item
verdicts. D14 stays individual. Auto-apply does not exist.

- **approve**: the fix applies in Phase 5.
- **reject**: a false positive; a one-line reason is mandatory, recorded verbatim (the training signal).
- **defer**: nothing happens; the finding resurfaces next sweep.

**Graduation.** A sweep advances a detector's streak only if it produced ≥1 finding and every one
was approved. Any reject resets the streak to 0 and drops it to `individual`; a no-finding sweep
or one with a deferral is neutral. Where allowed, two advancing sweeps earn `batch`; update the
trust table in Phase 5.

### Phase 5 — Apply + Log

- **Order:** archive moves, then the other edits, then the index, once, against the final paths.
  An edit of a file resets its idle clock: judge D3 and D10 by the `days_idle` of Phase 2.
- Apply tracker fixes **through the librarian** (`doc(update)`, `doc(move)`), never bare `git mv`, which
  orphans the catalog row (`id = sha256(abs_path)`). A D2, D3 or D10 archive move follows
  `references/d10-distill.md` step 5 (status patch, archive name, citation repair in the same
  commit); a D8 move only its step 5c. Each waits until that file's `real` entries are filed.
- A tracker superseded **by a successor** gets
  `doc(action="link", src_id=<successor>, dst_id=<old>, rel="supersedes")`, never a
  `status:"superseded"` patch; **src supersedes dst** (`references/supersedes.md`).
- After a `doc(move)`, run no `link_scan` with `write=true`: it is refused; edges are read from the files.
- File the sweep entry and set the due date in one call. The body is the sweep entry of
  `references/tracker-hygiene-log-template.md`, ending with the trust table after this sweep.
  `next_sweep_due` is today plus 30 days, as `YYYY-MM-DD` (the box takes any text; the hook
  ignores a value that is not a date):

  ```bash
  codescout box hygiene add --kind sweep --status done --title "Sweep YYYY-MM-DD" --text body - '{"fields":{"next_sweep_due":"YYYY-MM-DD"}}' <<'EOF'
  <the sweep entry>
  EOF
  ```

  The call commits the entry and prints its key.
- **A note about this skill** (a drift no detector sees, a reject reason that comes back, a change
  you propose) is a friction of the repository that develops the skill, never an entry of this
  project's hygiene box. When that repository, `claude-plugins`, has a checkout on this machine,
  follow `references/finding-owner.md`: search its `quality/frictions` first, add this sweep to a
  live entry that already covers it, and write there only after the operator's yes, with
  `codescout box --project <owner> quality/frictions add`. With no checkout, use
  `codescout box scratch add --kind friction`.
- One commit for the whole sweep, its message naming the sweep entry. In the entry, write "this
  commit" for it.

## Degradation rules

Read `references/degradation.md` when the convention docs, the librarian or `link_scan` are
missing, a sweep was interrupted, or the target is not the session's home project.

## Stop conditions

- Three rejects in a row from one detector: stop its findings this sweep, write the note about the
  skill, move on.
- More than ~25 findings outside the archive batch: show counts per detector first and ask which
  to triage; the rest defer.
