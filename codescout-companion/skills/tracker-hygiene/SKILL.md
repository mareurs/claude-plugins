---
name: tracker-hygiene
description: Use when asked to run a tracker hygiene sweep, audit tracker staleness or drift, clean up docs/trackers, before backlog triage or any "what's open?" report, or when the SessionStart banner says a tracker hygiene sweep is overdue. Interactive — every finding is human-gated; approved fixes apply via the librarian; each sweep adds an entry to the project's hygiene box. Also use when docs/trackers/tracker-hygiene-log.md exists and must move into the hygiene box.
---

# /codescout-companion:tracker-hygiene

Tracker corpora drift even after formal consolidation: index maps miss new
files, terminal trackers linger in live directories, "active" frontmatter
outlives the work. Drift is a **disagreement between three states** the
project already holds — this skill diffs them and lets a human gate every
fix.

| State | What it is | Where it lives |
|---|---|---|
| **Convention** | The local dialect: status vocabularies, archive dir, index format | `CONVENTIONS.md`, `TAXONOMY.md`, archive policy docs, the box readmes (`codescout box <key>` prints a box's statuses, fields and rules) |
| **Declared** | What the project *says* is true | index/README cluster maps, frontmatter `status:` |
| **Observed** | What *is* true | `git log -1` per file, actual directory, librarian catalog, `doc(action="list_stale")` |

Some `doc` actions named in this skill (`list_stale`, `link`, `augment`) are missing from the MCP tool list. They are still callable in the same form as the listed ones, and `codescout call doc '<json>'` reaches them from a shell.

**REQUIRED SUB-SKILL:** None. Composes with `reconnaissance` (per-task
drift-catching; this skill is the corpus-wide periodic sweep).

## When to Use

- Explicitly invoked, or the SessionStart banner says a sweep is overdue.
- Before backlog triage or any "what's open?" report.
- When recon or any session notices corpus-level drift (orphaned trackers,
  index rows pointing nowhere).

## When NOT to Use

- Mid-task single-tracker updates — that's normal editing.
- Single-bug archive moves — the project's ship sequence covers those.
- Anything in `docs/issues/` — bug-file discipline is v2 (D8), not yet here.
- **On a catalog that was not built on this machine** — every detector reads the
  catalog, so a fresh checkout makes them report the machine rather than the corpus.
  Run the precondition check below first; it is a gate, not a detector.

## Precondition — is this catalog even this machine's?

**Run this check before Phase 1. If it fires, STOP: repair the catalog, then
sweep.** Not a detector — a gate. Every detector below reads the catalog, and on
a catalog that was never built here they report facts about the *machine* while
sounding like facts about the *corpus*.

The librarian catalog is machine-local and git-ignored. A checkout that has not
been indexed on this host arrives missing its semantic index, its `cites` edges,
and every artifact augmentation — while the markdown bodies look perfect, because
those are the half that travels.

**Detect it — three cheap reads:**

```
librarian(action="doctor")     → summary.by_check.augmentation_declared_but_absent
index(action="verify")         → git_sync.behind_commits, memories.missing_count
```

Either `augmentation_declared_but_absent > 0` or `memories.missing_count > 0` means the
catalog is unrepaired. `link_scan` derives its edges from the files and has no
`edges_missing`. Read doctor's `summary.not_run` as well: a check listed there did not run on the checkout it
names, so its `by_check` count covers the other checkouts only (`summary.served` gives
the store each checkout was read from). Repair first, then start Phase 1.

Read `references/catalog-repair.md` when the check above fires: why the sweep is invalid until then, and the ordered repair.

## The loop — five phases

### Phase 1 — Learn

Read the project's convention surfaces to parameterize the detectors. Look
for, in order: a tracker index (`docs/trackers/README.md`, `docs/TAXONOMY.md`),
a conventions doc (`docs/trackers/CONVENTIONS.md`), an archive policy
(`docs/trackers/archive-cadence-policy.md` or equivalent). Extract: the
index format, the archive directory, status vocabularies, the staleness
threshold N (default **45 days** if none declared).

If no convention docs exist: announce it, run the **thin sweep** (D2/D3/D4/D9
only — no index to diff), and emit a synthetic finding recommending a
conventions bootstrap.

If `codescout box` does not list `hygiene`, make the box now:

```bash
codescout box new <skill dir>/hygiene-box hygiene --title "Tracker hygiene sweeps"
```

`<skill dir>` is the "Base directory for this skill" path that printed when the skill loaded. Run the two
commit lines it prints. The template holds the readme (kinds `sweep` and `meta`, the field `next_sweep_due`)
and the verb `check`.

If `docs/trackers/tracker-hygiene-log.md` exists, read `references/migration.md` and move it into the box
before the first sweep.

### Phase 2 — Inventory

Build both states. All shell via `run_command`; never pipe unbounded output.

- **Observed dates:** `for f in $(git -C <root> ls-files 'docs/trackers/*.md'); do echo "$(git -C <root> log -1 --format=%ad --date=short -- "$f")  $f"; done`
- **Observed placement:** which files sit in the live dir vs the archive dir.
- **Observed catalog:** `doc(action="find", kind="tracker", include_archived=true)` — note rows whose `status` or `rel_path` disagree with disk. This query is project-wide: it returns trackers **anywhere** in the project, including outside `docs/trackers/` (e.g. a subproject's `*/docs/*_TRACKER.md`). The file inventory above only sees `docs/trackers/` — so the two halves disagree on scope. Treat `docs/trackers/` as the sweep's authoritative scope; a catalog tracker living elsewhere is a *separate observation*, not a D1 index-drift finding. (If you reach for `librarian(action="doctor")` to find orphans, note it scans the **whole catalog across all projects** — filter its `missing_file` violations to this project's path.) `kind=tracker` can also return mis-classified `docs/issues/` bug files (a bug file carrying `kind: tracker`) — exclude `docs/issues/` from the cross-check; bug-file lifecycle is D8/v2.
- **Observed augmentation freshness:** `doc(action="list_stale", threshold_hours=168)`.
- **Observed citation-graph drift:** `librarian(action="link_scan")` (report mode) — record `counts.dangling` in the sweep entry; a jump vs the previous sweep is an observation worth a `meta` entry (materializing with `write=true` is a Phase-5 fix, gated like any other). On a derived-index checkout record `counts.dangling` alone: `counts.edges_missing` is absent and `write=true` is refused. Its population differs from the catalog scanner's: both count a 16-hex id that a non-empty old catalog does not hold (`counts.dangling_dead_ids` gives the derived share; on codescout 2026-11-21, 439 of 457), but the catalog scanner also counts a bare token whose prefix is known and that no document defines, and, with an empty catalog, every 16-hex id, while the derived report counts neither. So **do not compare the count across a sweep taken before the repository opted in and one taken after**; note in each sweep entry which side of the opt-in it was taken on.
- **Declared:** parse the index file's rows (file links + claimed status); read each tracker's frontmatter `status:` via `read_file`.

### Phase 3 — Diff (the detectors)

Run each detector; emit findings as `(detector, evidence pair, proposed fix,
confidence)`. An evidence pair always names both sides: *"declared X;
observed Y"*.

| ID | Name | Fires when | Proposed fix | Confidence |
|---|---|---|---|---|
| **D1** | index-drift | Live file absent from the index, or index row points at a missing/moved file | add or repoint the index row — *which* cluster/section is a per-file placement judgment, so gate the placement, not just the add | high |
| **D2** | terminal-not-archived | Frontmatter `archived`/`superseded` but file in live dir; or file in archive dir with `status: active` | `doc(update, patch={status:...})` + `doc(move, new_rel_path=...)` per archive policy — **but a tracker superseded *by a successor* uses a `supersedes` edge, not a status patch (see note below)** | high |
| **D3** | stale-active | `status: active` and no git touch in N days | **a question** — archive, or confirm still-live? Never presume archive | low, by design |
| **D4** | frontmatter-catalog-mismatch | Catalog row disagrees with file frontmatter, or file has no catalog row / no `kind:` | reconcile via `doc(update)`; `librarian(action="reindex")` for orphans (a checkout whose rows are not kept makes none: read `summary.not_run`) | high |
| **D5** | canonical-conflict | Two live trackers claim one topic (tag/topic overlap + index cluster), or a child restates its canonical's status | judgment call — merge, link, or bless the fork | low |
| **D9** | augmentation-stale | `doc(action="list_stale")` returns the artifact | refresh **only if mechanical**, else defer to owner (see the D9 rule below) — never fabricate | medium |
| **D10** | session-log-decay | File matches `*session-log*.md` in the live dir, frontmatter `status: active` or `draft`, AND (no git touch in ≥21 days, OR D12 fires on it). A commit that only repoints citations or records a sweep is not a touch | propose **distill-then-archive** (procedure below) — never a bare archive; every sub-step is its own gate | low, by design |
| **D11** | promotion-pointer drift | An **active** entry claims a promoted status and the claim does not hold at the target: no `Promoted-to:` named, a named destination whose heading is absent, or a destination whose current text no longer carries the promoted claim | one of three verdicts — **repoint** / **absorbed** / **retire** — never a blanket relink, and never a `Status:` downgrade | high for "heading absent" (syntactic); **low by design** for the other two |
| **D12** | oversized-tracker | A live tracker (not in the archive dir) is ≥150 KB or holds ≥300 entries. Run `python3 <skill-dir>/d12_sizes.py docs/trackers`; it prints name, bytes and entries, and exits 1 when it lists a file. Evidence pair: "declared: active; observed: N KB, M entries" | **a question for the owner**: distill-then-archive by the D10 procedure, or rotate to a successor file. A file that is a rendered snapshot of catalog params (`expects_augmentation`) is rotated through `doc`, never edited by hand | low, by design |

D6 (entry-level verify-open), D7 (citation format), D8 (`docs/issues/`
discipline) are **v2** — do not improvise them mid-sweep; a drift you notice
outside D1–D5/D9/D10/D11/D12 is a `miss` `meta` entry, which is how v2 earns its way in.

**D9 defer-vs-refresh — default to defer.** Before synthesizing a D9 refresh, read
the augmentation's own prompt. Auto-refresh **only** when that prompt describes a
mechanical, gather-driven body ("summarize recent commits," a status rollup) — one
you can regenerate from the gathered context without domain judgment. If the prompt
is append-only or domain-expert (invariants, decisions, judgment-authored lessons —
e.g. an `SI-N` solving-invariants registry), or you are unsure, **defer to the
owner**: record the finding, do NOT synthesize entries, and do NOT reset the
staleness clock (it should re-surface next sweep). Fabricating into a domain
registry is the worst outcome; deferring a mechanical one only costs a re-run.

Read `references/supersedes.md` when a tracker is terminal because a successor replaced it (D2/D5): `supersedes` is an edge, not a status, and its direction is the trap.

Read `references/d10-distill.md` when D10 fires: the distill-then-archive sequence, each mutation its own Phase-4 gate.

Read `references/d11-promotion.md` when D11 fires (it runs every sweep): the three verdicts (repoint, absorbed, retire) and how to read the target.

### Phase 4 — Triage (interactive, one finding at a time)

Read the **detector trust table** of the newest `sweep` entry first: run
`codescout box hygiene list --all` (a `sweep` is filed `done`, so the plain list hides it), then
`codescout box hygiene show <newest key> --full`. When the box has no `sweep` entry, read the table from
`## Detector trust state` of `docs/trackers/tracker-hygiene-log.md` if that file exists, else start from the
all-`individual` table of `references/tracker-hygiene-log-template.md`. For detectors in
`individual` mode (v1 default: all), present each finding as its own
`AskUserQuestion`: the evidence pair, the proposed fix, the detector name.
**Batching homogeneous findings:** when a detector produces several findings that
share one fix shape (e.g. many D1 "add index row"), you may present them as a
single gate listing every finding with a *per-item* approve/reject/defer, instead
of one question each — presentation only, not auto-approval; every finding still
gets its own verdict. Keep strict one-at-a-time for judgment-heavy detectors
(D3, D5) and any detector whose fixes differ per finding.
Verdicts:

- **approve** — fix applies in Phase 5.
- **reject** — false positive. A one-line reason is mandatory; it is the
  training signal. Record it verbatim.
- **defer** — no action; the finding recomputes and resurfaces next sweep.

For detectors that have graduated to `batch` mode, present all of that
detector's findings as one batch gate (same per-item verdicts). Auto-apply does
not exist at any trust level.

**What advances graduation.** A sweep advances a detector's streak *only if the
detector produced ≥1 finding and every one was approved* (zero rejects, zero
defers). Any reject resets the streak to 0 and drops the detector back to
`individual`. A no-finding sweep, or any sweep with a deferral, is **neutral** —
the streak is unchanged (no evidence the detector fired *and was right*). Batch
mode is earned after two consecutive advancing sweeps; update the trust table in
Phase 5.

Nothing is edited before its verdict.

### Phase 5 — Apply + Log

- Apply approved fixes **through the librarian** — `doc(update)`,
  `doc(move)` — never bare `git mv`, which orphans the catalog row
  (`id = sha256(abs_path)`).
- For a tracker superseded **by a successor**, archive via a `supersedes` edge —
  `doc(action="link", src_id=<successor>, dst_id=<old>, rel="supersedes")` —
  never a `status:"superseded"` patch: the edge flips status and emits the event
  (see the supersedes note in Phase 3, including the direction warning — **src
  supersedes dst**, so the DST is the one marked `superseded`).
- After applying `doc(move)`, run no `link_scan` write: `write=true` is refused, and the
  index reads every edge from the files, so a move leaves no edge to heal.
- File the sweep entry and set the due date in one call. The body is the sweep
  entry of `references/tracker-hygiene-log-template.md`, ending with the
  detector trust table after this sweep (zero-reject streaks, demotions). The
  field `next_sweep_due` is today plus 30 days. It must read `YYYY-MM-DD`: the box accepts any
  text there, and the hook ignores a value that is not a date:

  ```bash
  codescout box hygiene add --kind sweep --status done --title "Sweep YYYY-MM-DD" --text body - '{"fields":{"next_sweep_due":"YYYY-MM-DD"}}' <<'EOF'
  <the sweep entry>
  EOF
  ```

  The call commits the entry and prints its key.
- File a `meta` entry for anything about the skill itself: a `miss` (drift found
  outside the detectors), a `false-positive-pattern` (recurring reject reason), a
  `proposal`. The body starts with the line `**Verdict:** <verdict>`:

  ```bash
  codescout box hygiene add --kind meta --title "<one-line title>" --text body - <<'EOF'
  **Verdict:** <verdict>
  <the observation>
  EOF
  ```
- One commit for the whole sweep, message referencing the sweep entry. Cite
  SHAs in the project's citation format for *external* references; the sweep
  entry cannot cite its own commit's SHA (it lives inside that commit) — write
  "this commit" there.

## Degradation rules

- **No convention docs** → thin sweep + bootstrap-recommendation finding.
- **Librarian unavailable / catalog empty** → skip D4 and D9; say so in the
  sweep entry, so the gap is visible rather than silent.
- **`link_scan` unavailable** (older codescout build; the action isn't present)
  → skip the Phase-5 edge repair; note it in the sweep entry so the graph-repair
  gap is visible, not silent. (`link_scan` shipped on codescout `experiments`
  2026-07-05; not every build has it.)
- **Interrupted sweep** → safe by construction: nothing applies ungated,
  the box entry is the last write, findings recompute next sweep.
- **Foreign-project sweep (target ≠ session home)** → the catalog detectors
  (D4, D9) run via `doc()` / `doc(action="list_stale")`, which query only the
  ACTIVE project and take **no** `workspace=` param. So you MUST
  `workspace(action="activate", path=<target>, read_only=false)` before Phase 2,
  and confirm the response shows `read_only: false` — a read-only activation
  blocks Phase 5 apply and the box bootstrap. Restore the home project before
  the turn ends. Pinning `workspace=` reaches only
  the file-based detectors (D1/D2/D3 via `run_command`/`read_file`), never the
  catalog — so a pinned-not-activated sweep silently runs at most half the detectors.

## Stop conditions

- The user rejects three findings in a row from the same detector — stop
  presenting that detector's findings this sweep, log a
  `false-positive-pattern` `meta` entry, move on.
- More than ~25 findings total — present counts per detector first and ask
  which detectors to triage this session; the rest defer.

## The box (per project)

The box `hygiene` (`docs/boxes/hygiene/hygiene/`), made from this skill's
`hygiene-box` template (entry templates: `references/tracker-hygiene-log-template.md`). Holds `sweep` entries and `meta`
entries; the newest `sweep` entry carries the detector trust table. The
companion's SessionStart hook reads the greatest `next_sweep_due` in the
frontmatter of its entries (and the flat log's `next-sweep-due:` when no entry
has one) and nudges when it is due — setting that field is part of every
sweep's Phase 5.

Promotion of a `meta` entry mirrors reconnaissance's R-N flow: proposals confirmed
across 2+ sweeps → PR against this SKILL.md citing the entry keys → mark
`promoted` with commit SHA + plugin version.

## Growth path (so future sessions don't re-litigate)

1. **v2 detectors:** D6 entry-level verify-open, D7 citation-format,
   D8 `docs/issues/` archive discipline — added when file-level sweeps are
   trusted and `miss` entries demand them.
2. **Batch approval** per detector via the trust table (mechanical rule
   above).
3. **Substrate promotion:** when D1/D2/D4 hold sustained zero-reject
   records, their detection graduates to a Rust
   `librarian(action="audit_trackers")` beside `audit_doc_refs`; the skill
   then consumes its output and keeps only triage in skill-land.
