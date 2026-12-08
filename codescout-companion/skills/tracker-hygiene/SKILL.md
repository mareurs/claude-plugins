---
name: tracker-hygiene
description: Use when asked to run a tracker hygiene sweep, audit tracker or memory staleness or drift, clean up docs/trackers, before backlog triage or any "what's open?" report, or when the SessionStart banner says a tracker hygiene sweep is overdue. Interactive — every finding is human-gated; approved fixes apply via the librarian; each sweep adds an entry to the project's hygiene box. Also use when docs/trackers/tracker-hygiene-log.md exists and must move into the hygiene box.
---

# /codescout-companion:tracker-hygiene

Drift is a **disagreement between three states** the
project already holds; this skill diffs them and a human gates every fix.

| State | What it is | Where it lives |
|---|---|---|
| **Convention** | The local dialect: status vocabularies, archive dir, index format | `CONVENTIONS.md`, `TAXONOMY.md`, archive policy docs, the box readmes (`codescout box <key>` prints a box's statuses, fields and rules) |
| **Declared** | What the project *says* is true | index/README cluster maps, frontmatter `status:` |
| **Observed** | What *is* true | `git log -1` per file, actual directory, librarian catalog, the `doc` tool's `list_stale` action |

The `doc` actions `link` and `augment` are missing from the MCP tool list; `codescout call doc '<json>'` reaches them from a shell.

## When to Use

- Explicitly invoked, or the SessionStart banner says a sweep is overdue.
- Before backlog triage or any "what's open?" report.
- When a session notices corpus-level drift (orphaned trackers, index rows pointing nowhere).

Not for: a mid-task edit of one tracker, or a single-bug archive move (the project's ship
sequence covers it). `docs/superpowers/` and `docs/plans/` are never swept.

## Precondition — is this catalog even this machine's?

**A gate, run before Phase 1.** The librarian catalog is machine-local: on a checkout not
indexed on this host every detector reports the machine, not the corpus.

```
librarian(action="doctor")     → summary.by_check.augmentation_declared_but_absent
run_command("codescout index --verify") → git_sync.behind_commits, memories.missing_count
```

- `augmentation_declared_but_absent > 0`: **STOP**, repair, then sweep. Read
  `references/catalog-repair.md`: why the sweep is invalid until then, and the ordered repair.
- `memories.missing_count > 0` does not stop the sweep (no detector reads the memory index;
  D13 reads topic files): repair it by step 2 of that reference and go on.
- Before trusting a doctor count (`summary.not_run`, `missing_file` after a move or deletion in
  this session), read § Reading the doctor of that reference.

## The loop — five phases

### Phase 1 — Learn

Read the convention surfaces: a tracker index (`docs/trackers/README.md`, `docs/trackers/INDEX.md`,
`docs/TAXONOMY.md`, or any file that maps the other trackers: list `docs/trackers/` before you
conclude there is none), a conventions doc (`docs/trackers/CONVENTIONS.md`), an archive policy
(`docs/trackers/archive-cadence-policy.md` or equivalent). Extract the index format, the archive
directory, the status vocabularies and the staleness threshold N (default **45 days**).

No convention docs: say so, run the **thin sweep** (every detector but D1 and D5, which read the
index), and emit a finding recommending a conventions bootstrap.

If `codescout box` does not list `hygiene`, make the box now. First run `git diff -- .gitignore`:
when it holds changes other than the line `/.codescout/derived.db*`, stop and tell the operator.
Otherwise make sure `.gitignore` holds that line and commit it by name when it changed. Then:

```bash
codescout box new <skill dir>/hygiene-box codescout/hygiene --title "Tracker hygiene sweeps"
```

`<skill dir>` is the "Base directory for this skill" path printed when the skill loaded. Run the
two commit lines it prints.

If `docs/trackers/tracker-hygiene-log.md` exists, read `references/migration.md` and move it into the box
before the first sweep.

### Phase 2 — Inventory

All shell via `run_command`; never pipe unbounded output. The file detectors cover the flat
files of `docs/trackers/` and `docs/issues/` and their archive dirs, never `docs/boxes/`.

- **Files:** `python3 <skill dir>/../box-layout/layout_inventory.py <repo> --json`
  (`--stale-days N` for another N): per flat file `shape`, `status`, `days_idle`, `readers`
  (repository files and installed skills under `${CLAUDE_CONFIG_DIR:-$HOME/.claude}` that name
  it) and `archive` (`idle-no-reader`, `terminal-status` or null). Archive dirs: `git ls-files`.
- **Boxes:** for each collection of `codescout box --json`, run `codescout box <key> check` and
  relay its findings as printed; never re-derive them. Unused, misused and redundant boxes
  belong to the `box-layout` skill.
- **Catalog:** `doc(action="find", kind="tracker", include_archived=true)`: rows whose `status`
  or `rel_path` disagree with disk. It is project-wide: a tracker outside `docs/trackers/` is a
  separate observation, not D1. Exclude `docs/issues/` from this cross-check (a bug file may
  carry `kind: tracker`): only the survey's `terminal-status` rows (D8) concern bug files.
  `librarian(action="doctor")` scans every project: filter `missing_file` to this one's path.
- **Augmentation freshness:** D9 runs only on a binary whose `doc` tool lists the action
  `list_stale` (`codescout call doc help`; stale after 168 hours); otherwise record
  `D9: not run (no list_stale)` in the sweep entry and go on.
- **Citation graph:** `librarian(action="link_scan")` (report mode): record `counts.dangling`
  (a jump since the last sweep is worth a `meta`). A derived-index checkout has no
  `counts.edges_missing` and refuses `write=true`. Never compare the count across the opt-in to
  the derived index (`references/catalog-repair.md`, last section); note each sweep's side.
- **Declared:** the index rows (links, claimed status) and each tracker's frontmatter `status:`.
- **Memories:** the reads of `references/memory-drift.md` (D13).

### Phase 3 — Diff (the detectors)

Each finding is `(detector, evidence pair, proposed fix, confidence)`; the evidence pair names
both sides: *"declared X; observed Y"*.

| ID | Name | Fires when | Proposed fix | Confidence |
|---|---|---|---|---|
| **D1** | index-drift | Live file absent from the index, or index row points at a missing/moved file | add or repoint the row; gate the placement (which cluster/section), not just the add | high |
| **D2** | terminal-not-archived | Frontmatter `archived`/`superseded` but file in live dir; or file in archive dir with `status: active` | `doc(update, patch={status:...})` + `doc(move, new_rel_path=...)` per archive policy; a tracker superseded *by a successor* gets a `supersedes` edge instead (`references/supersedes.md`) | high |
| **D3** | stale-active | A tracker row with `archive` `idle-no-reader`: no git touch in N days, no live reader | archive whole, under the name rule of `references/d10-distill.md` step 5; joins the archive batch | medium |
| **D4** | frontmatter-catalog-mismatch | Catalog row disagrees with file frontmatter, or file has no catalog row / no `kind:` | reconcile via `doc(update)`; `librarian(action="reindex")` for orphans (a checkout whose rows are not kept makes none: read `summary.not_run`). No `kind:` line while the catalog row holds the right kind is no finding: a ledger refuses that edit | high |
| **D5** | canonical-conflict | Two live trackers claim one topic (tag/topic overlap + index cluster), or a child restates its canonical's status | judgment call — merge, link, or bless the fork | low |
| **D8** | bug-file discipline | An inventory row of a bug file with `archive` `terminal-status` (`fixed`, `closed`, `wontfix` and kin) | joins the archive batch; moves to `docs/issues/archive/` with its status and name unchanged, so only step 5c (citation repair) of `references/d10-distill.md` applies. A bug file with `status: template` is never archived | high |
| **D9** | augmentation-stale | The `doc` tool's `list_stale` action returns the artifact (Phase 2) | refresh **only if mechanical**, else defer to the owner (`references/d9-refresh.md`); never fabricate | medium |
| **D10** | session-log-decay | A `session-log` row idle 21 days with no reader (`archive` `idle-no-reader`), or one D12 fires on. A commit that only repoints citations or records a sweep is not a touch: add such a log by hand | joins the archive batch, archived whole; distill-then-archive (`references/d10-distill.md`) only for a log the operator picks there | medium; low for a distill |
| **D11** | promotion-pointer drift | An **active** entry claims a promoted status that does not hold at the target: no `Promoted-to:`, a destination heading absent, or a destination text that no longer carries the claim | **repoint** / **absorbed** / **retire**; never a blanket relink, never a `Status:` downgrade (`references/d11-promotion.md`) | high for "heading absent"; **low by design** otherwise |
| **D12** | oversized-tracker | A live tracker ≥150 KB or ≥300 entries (`python3 <skill dir>/d12_sizes.py docs/trackers` lists them, exit 1 when any). Evidence: "declared: active; observed: N KB, M entries" | **ask the owner**: distill-then-archive (D10 procedure) or rotate to a successor; a rendered snapshot of catalog params (`expects_augmentation`) rotates through `doc`, never by hand | low, by design |
| **D13** | memory-drift | A project memory topic (`research/*` included, private not): drifted anchors, a missing cited path, a `research/*` topic idle 45 days that nothing names, two topics on one subject, a ledger-like topic | one gate answer per rule: `reviewed`, edit, the `box-layout` skill, or delete (`research/*` only, never the default; `references/memory-drift.md`) | medium for drift and dead paths; low otherwise |

D6 (entry-level verify-open) and D7 (citation format) are **v2**: do not improvise them. A drift
outside these detectors is a `miss` `meta` entry, which is how v2 earns its way in.

D3 takes the rows that are not `session-log`, D10 the `session-log` rows; a live file already
`archived` or `superseded` is D2's only. Read the `references/` file a row names before acting on
its finding; D11 and D13 run every sweep.

### Phase 4 — Triage (interactive)

**The archive batch comes first.** Every D3, D8 and D10 file forms one gate from the first
sweep on: a batch by design, outside trust graduation. One screen lists each file, its reason
(`idle-no-reader` or `terminal-status`, plus its `readers` when present) and its open entries:
the records of `codescout trackers inventory <path> --json` whose `raw_status` is not terminal
(`fixed*`, `closed`, `wontfix*`, `resolved`, `done`, `superseded`, `promoted-to-*`), or for a
session log the rows of `python3 <skill dir>/d10_extract.py <log.md>`. A D8 bug file has no open
entries: skip its inventory call.
Per file: **archive** (the default), **reject** (one-line reason), **defer**, or for a session
log **distill**. For a file approved for archive, each open entry is **real** or **stale**, and
each `real` entry is filed in the bug home before its file moves, citing the archived path and
entry token: `codescout box bugs add --title "…" --severity <low|medium|high>` if a `bugs` box exists, else a bug file
in `docs/issues/` per project convention. A rejected or deferred file has neither.

**The other detectors.** Read the trust table of the newest `sweep`:
`codescout box hygiene list --all` (a `sweep` is filed `done`; the plain list hides it), then
`codescout box hygiene show <newest key> --full`; with none, `## Detector trust state` of
`docs/trackers/tracker-hygiene-log.md` if it exists, else the starting table of the
template. In `individual` mode (the default) each finding is its own `AskUserQuestion`: evidence
pair, fix, detector. Findings of one fix shape (many D1 "add index row") may share a gate with a
per-item verdict; not for D5, D13 or fixes that differ. A `batch` detector gets one gate with
per-item verdicts. Auto-apply does not exist at any trust level.

- **approve**: the fix applies in Phase 5.
- **reject**: a false positive; a one-line reason is mandatory, recorded verbatim (the training signal).
- **defer**: nothing happens; the finding resurfaces next sweep.

**Graduation.** A sweep advances a detector's streak only if it produced ≥1 finding and every one
was approved. Any reject resets the streak to 0 and drops it to `individual`; a no-finding sweep
or one with a deferral is neutral. Two consecutive advancing sweeps earn `batch`; update the
trust table in Phase 5.

Nothing is edited before its verdict.

### Phase 5 — Apply + Log

- Apply fixes **through the librarian** (`doc(update)`, `doc(move)`), never bare `git mv`, which
  orphans the catalog row (`id = sha256(abs_path)`). A D3 or D10 archive move follows
  `references/d10-distill.md` step 5 (status patch, archive name, citation repair in the same
  commit); a D8 move only its step 5c. Each waits until that file's `real` entries are filed.
- A tracker superseded **by a successor** gets
  `doc(action="link", src_id=<successor>, dst_id=<old>, rel="supersedes")`, never a
  `status:"superseded"` patch; **src supersedes dst** (`references/supersedes.md`).
- After a `doc(move)`, run no `link_scan` write: `write=true` is refused; the index reads every
  edge from the files.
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
- A `meta` entry records anything about the skill itself: a `miss` (drift outside the
  detectors), a `false-positive-pattern` (recurring reject reason), a `proposal`. The body starts
  with `**Verdict:** <verdict>`:

  ```bash
  codescout box hygiene add --kind meta --title "<one-line title>" --text body - <<'EOF'
  **Verdict:** <verdict>
  <the observation>
  EOF
  ```
- One commit for the whole sweep, its message naming the sweep entry. The entry cannot cite its
  own commit's SHA: write "this commit"; cite external SHAs in the project's format.

## Degradation rules

Read `references/degradation.md` when the convention docs, the librarian or `link_scan` are
missing, a sweep was interrupted, or the target is not the session's home project.

## Stop conditions

- Three rejects in a row from one detector: stop its findings this sweep, log a
  `false-positive-pattern` `meta` entry, move on.
- More than ~25 findings outside the archive batch: show counts per detector first and ask which
  to triage; the rest defer.

## The box (per project)

`hygiene` (`docs/boxes/hygiene/hygiene/`, template `hygiene-box`, entry templates in
`references/tracker-hygiene-log-template.md`) holds `sweep` and `meta` entries. The SessionStart
hook reads the greatest `next_sweep_due` (the flat log's `next-sweep-due:` when no entry has one)
and nudges when it is due. A `meta` proposal is promoted by § How to sync of the template.
