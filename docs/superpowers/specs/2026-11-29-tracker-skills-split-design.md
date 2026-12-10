---
kind: spec
status: draft
title: Split tracker work into box-layout, tracker-hygiene and a temporary migrating-trackers
---

# Split tracker work into box-layout, tracker-hygiene and a temporary migrating-trackers

## Intent

Tracker migration moves too much. Many flat trackers are stale when they reach `migrating-trackers`, and the skill moves whatever it gets: it never asks whether a tracker should live on. `tracker-hygiene` could answer that, but its stale detector (D3) is a per-file question that never presumes archive, so a stale tracker passes through.

The operator wants three things:

1. Archive harder before a migration: hygiene runs first, and a stale tracker is archived, not migrated.
2. Separate what stays from what goes. `migrating-trackers` is temporary and disappears when the migration era ends. Generic rules go into skills that stay.
3. A permanent skill that sees the whole picture of what a project keeps and decides which boxes it should have, so boxes are neither unused nor misused.

The test project is `eduplanner-ui` (`~/work/mirela/eduplanner-ui`), which has never been migrated and has no box.

## Goals

- Three skills, one job each:
  - `box-layout` (new, permanent): survey everything a project keeps as records, and propose the box layout: which boxes, which flat source goes where, which box is unused, misused or redundant.
  - `tracker-hygiene` (permanent, rewritten): keep the corpus true, with an archive-by-default policy for stale material, decided in one gate.
  - `migrating-trackers` (temporary): move one flat tracker into the box that `box-layout` chose. Its description and first line say it is temporary.
- Dependency direction: the temporary skill depends on the permanent ones; a permanent skill never names the temporary one. Deleting `migrating-trackers` at the end touches its folder and the items of its removal manifest, nothing else.
- Fewer gates per sweep than today: one gate for the stale set, not one question per file.
- A smaller `tracker-hygiene/SKILL.md` (34.8 KB today).

## Non-goals

- `docs/superpowers/` and `docs/plans/`: specs and plans are not managed by any of the three skills. They stay where they are (operator decision, 2026-11-29).
- ADRs stay files. They are long documents read whole; a box adds nothing.
- Memory topics are not moved. `box-layout` may flag a topic that behaves like a ledger (for example `innovaplan-sync-ui-backlog` in eduplanner-ui), nothing more.
- No binary change in codescout. Wanted binary changes (for example `trackers check` skipping `scripts/`) are filed, not built here.

## Anti-goals

- An archive that loses an open, real problem. Every open entry of an archived tracker is shown in the gate; a real one gets a home before the file moves.
- Ungated writes. Every mutation stays human-gated; "aggressive" changes the default answer, not the gate.
- Migration text left behind in a permanent skill after the temporary one is deleted.
- A new surface for its own sake: `box-layout` keeps no box of its own (see Decisions).

## Constraints

- Repo iron law (CLAUDE.md § IRON LAW): simplicity, natural for an agent, token economy, few turns. Adding `box-layout` costs one more skill description in every session's context (about 300 bytes) and one more skill load in a migration. It is worth it because its job (the layout of boxes) outlives the migration and has no home today.
- Skill edits are live only after `release.sh` (CLAUDE.md § Plugin Install Path).
- Tests that pin the text of these skills: `codescout-companion/skills/migrating-trackers/migrating-trackers.test.sh`, `tests/lib/skill_call_legality.py` (runs the hygiene box lines for real and checks the SessionStart hook reads them), `tests/lib/skill_contract_calls.py`, `codescout-companion/skills/tracker-hygiene/d10-extract.test.sh`, `d12-sizes.test.sh`, `hygiene-box/scripts/tests/test_check.py`, `codescout-companion/hooks/session-start.test.sh`. Manual scenarios: `tests/scenarios/migrating-trackers.md`, `tests/scenarios/tracker-hygiene-archive-naming.md`.
- The SessionStart hook (`codescout-companion/hooks/session-start.mjs`, `readHygieneDue`) reads `next_sweep_due` from `docs/boxes/codescout/hygiene/` and falls back to the flat log's `next-sweep-due:`. The box path and field name must not change.
- eduplanner-ui is another person's project with a dirty working tree (5 dirty paths on 2026-11-29). All trial work runs in a git worktree outside the system temp directory, nothing is pushed, and the operator approves before the first write there.

## Approaches

### Decision 1 — who drives the migration flow

- **A. `migrating-trackers` drives (chosen).** It runs `tracker-hygiene`, then `box-layout`, then moves what is left. The permanent skills know nothing about migration. Cost: three skill loads in a migration.
- B. `box-layout` drives. One entry point, but temporary text lands in a permanent skill and must be found and removed later.
- C. One skill with three sections. Rejected by the operator: it mixes temporary and permanent text.

### Decision 2 — how aggressive hygiene archiving is

- **A. Archive by default, in one gate (chosen).** A tracker idle for N days with no live reader is listed as "archive" in one batch gate; the operator rejects the exceptions. Open entries of those trackers are shown in the same gate; a real one is filed in the project's bug home before the file moves. The file is archived whole, under its own name; D10 distillation runs only for a tracker the operator picks. Cost: an unpromoted lesson stays only in the archive (still searchable). Confidence medium.
- B. One question per tracker with "archive" preselected. Fine control, but 10 trackers are 10 gates: the fatigue the operator wants removed.

## Design

### The flow during the migration era

```
migrating-trackers (temporary, drives)
  1. tracker-hygiene   → archive what is stale (one gate), file real open entries
  2. box-layout        → the layout plan: target box per remaining source, boxes to make
  3. per source, the existing loop: inventory → mapping → apply → check → review → commit
```

After the era, `tracker-hygiene` and `box-layout` run on their own: hygiene on its 30-day due date, `box-layout` when a new flat tracker appears, when `codescout box check` reports box candidates, or when the operator asks.

### box-layout (new, permanent)

**One sentence:** decide which boxes a project should have and where each body of records belongs.

**Inputs** (read-only):

- Flat sources: `docs/trackers/*.md` (live, not `archive/`) and `docs/issues/*.md` (bug files).
- Boxes: `codescout box --json` (every collection: summary, live entries, hot view) and `codescout box check` (box candidates: a topic with at least `candidate_min` open entries in `runtime/runtime`, `src/cli/boxes/root.rs:133` in codescout).
- Templates: the binary's (`codescout box new` lists `constitution`, `issues`, `runtime`, `worklog`) and the skills' (`recon-box`, `hygiene-box`, `pika-box`).
- Memory topic names, only to flag one that behaves like a ledger.

**One survey call.** A script `layout_inventory.py` beside `SKILL.md` prints one row per source: path, shape (record ledger with `PREFIX-N` entries, bug-file folder, session log, snapshot, policy), record count and open count (from `codescout trackers inventory --json` where it parses, `-` otherwise), last git touch, frontmatter status, readers and writers (a non-archive file outside the source's folder that names its path). This answers the context-migration friction "the migrating-trackers skill has no command to list the remaining flat trackers".

**Findings, each with a proposed action:**

| Finding | Fires when | Proposal |
|---|---|---|
| homeless records | a live flat source holds records and no box takes them | target box (existing, or new from a named template) |
| unused box | a collection has no live entry and no entry added in 60 days | retire it (its readme's `exit_when`) or keep with a reason |
| misused box | a box's entries fit another box's `summary` better than their own | refile, or widen the readme's `summary` |
| redundant boxes | two collections with overlapping `summary` and entry kinds | merge into one |
| box candidate | `codescout box check` lists a topic | make a box, or record `not_a_box` |
| no-box source | a source with no records (snapshot, policy) | move out as a report or convention (`doc(move)`), never a box |
| ledger in memory | a memory topic holds dated, status-bearing items | flag to the operator only |

**Where the decisions live.** `box-layout` keeps no box. Each accepted layout decision is a `decision` entry in the root ledger `runtime/runtime`, the place the binary already reads `not_a_box` from. A repository without `runtime` gets it first (`codescout box new runtime --title Runtime`, after the `/.codescout/derived.db*` ignore line), gated.

**Gate.** The plan is one screen: the table of sources with their target, the boxes to make, the boxes to retire or merge. Per-row approve, reject, defer.

### tracker-hygiene (permanent, rewritten)

Kept: the precondition gate, the five phases, the hygiene box and its `sweep`/`meta` entries, `next_sweep_due`, the trust table, D1, D2, D4, D5, D9, D11, D12, the `supersedes` edge rule.

Changed:

- **D3 becomes archive-by-default.** Fires when a live tracker has no git touch for N days (default 45) and no live reader (same reader rule as `layout_inventory.py`). Proposal: archive whole, under its own name (`docs/trackers/archive/<name>.md` when stem-cited, `<name>-<YYYY-MM-DD>.md` when not, as D10 step 5 says today). Confidence: medium, not low. All D3 findings form one batch gate from the first sweep; trust graduation does not apply to it, because it is a batch by design.
- **Open entries in the gate.** For each D3 file the gate lists its open entries (from `codescout trackers inventory`, or `d10_extract.py` for a session log). The operator marks the real ones; each gets one entry in the project's bug home (the `bugs` box when it exists, else a bug file in `docs/issues/`) that cites the archived file and the entry token. The archive move waits for those writes.
- **D10 becomes opt-in.** A session log idle 21 days joins the D3 batch. Distill-then-archive runs only for a log the operator picks in the gate.
- **D8 (bug-file discipline) enters v1 in a minimal form:** a bug file in the live `docs/issues/` whose status is terminal (`fixed`, `closed`, `wontfix`) joins the same archive batch, moved to `docs/issues/archive/`. Entry-level verify-open (D6) stays v2.
- **Size.** `SKILL.md` keeps the loop, the detector table and the gate rules. The long procedures move to `references/`: catalog repair (precondition detail), D10 distillation, D11 reading rules, the `supersedes` direction note with its evidence. Target: `SKILL.md` at most 15 KB.
- **Known hygiene-box items** of this repository (`docs/boxes/codescout/hygiene/`, HY-1 to HY-7) are read during the rewrite; each one the rewrite fixes is closed with the commit.
- `SKILL.md` does not mention `migrating-trackers`. Its own migration part (`references/migration.md`, for the old flat log) is a temporary file on the removal manifest.

### migrating-trackers (temporary)

- The description starts by saying the skill is temporary: "Temporary until every flat tracker is moved. Use when ...".
- New Step 0.5: before the loop, a `tracker-hygiene` sweep of the same day (the newest `sweep` entry's date) and a `box-layout` plan exist. If not, run them first.
- Step 1 (Pick) reads the `box-layout` plan instead of building its own list. The target of each mapping is the plan's box.
- Rule: a source that the plan marks archive or no-box is never migrated.
- The skill carries its removal manifest in `references/removal.md`: every file and line to delete or change when the era ends (below). Removal trigger: the operator declares the era over, or the codescout binary drops `trackers apply`.

### Removal manifest (what the end of the era deletes)

- `codescout-companion/skills/migrating-trackers/` (whole folder).
- `tests/scenarios/migrating-trackers.md`, `tests/lib/tracker-migration-fixture.sh`, and the migrating-trackers cases of `tests/lib/skill_call_legality.py` and `skill_contract_calls.py` if any.
- The flat-log fallback in `readHygieneDue` (`session-start.mjs`, the `tracker-hygiene-log.md` read) and its cases in `session-start.test.sh`.
- The owning skills' migration parts: `codescout-companion/skills/{tracker-hygiene,reconnaissance}/references/migration.md`, `buddy/skills/{codescout-pika,prompt-hamsa}/references/migration.md`, their one-line pointers in each `SKILL.md`, and the "or when docs/trackers/<name>.md exists" clause of each description. The buddy ones need a buddy release.
- CLAUDE.md § "A skill that makes a box also migrates its old tracker", and the descriptions' "or when docs/trackers/<name>.md exists" clauses.

## Validation on eduplanner-ui

In a git worktree of eduplanner-ui (outside the system temp directory), after the operator's go:

1. `box-layout` survey: every live tracker and bug file appears in the table with a shape and a count.
2. `tracker-hygiene` sweep: expected D3 candidates on 2026-11-29 include `codescout-usage-frictions.md` (touched 2026-06-11) and `innovaplan-backend-asks.md` (2026-10-08); expected D8 candidates are the 28 `fixed` bug files. Measure the number of gates (target: one archive gate plus one gate per other detector with findings).
3. `migrating-trackers` moves one remaining tracker into the planned box.
4. Nothing is pushed and nothing touches Mirela's main checkout. Findings about the skills go to the boxes of claude-plugins (frictions, hygiene `meta`) and migration lessons to `context-migration` in the codescout checkout.

## Open questions for the operator

1. **A stale tracker that an owning skill migrates** (`reconnaissance-patterns`, `codescout-usage-frictions` in eduplanner-ui). **Decided 2026-11-29: archive.** D3 treats an owned tracker like any other. Its open entries go through the same gate, and the owner's box is made at the skill's first write. The owner's migration part runs only for an owned tracker that is still live after the sweep (in eduplanner-ui, `tracker-hygiene-log.md`, touched 2026-11-05).
2. **The eduplanner-ui trial and the derived index.** `box new runtime` and the catalog repair need the line `/.codescout/derived.db*` in `.gitignore`, which is dirty in Mirela's checkout, and `.gitignore:73` ignores all of `.codescout/`, so a worktree starts with no memories. May the trial commit that line in its worktree branch? **Decided 2026-11-29: yes**, in the worktree branch of the trial only.

## Calls made by the author (check these)

- **Owning skills' migration parts stay where they are** (option (a) of the first draft). A part is a temporary file inside a permanent skill and names `migrating-trackers`; that is allowed because the part itself is on the removal manifest. Option (b), moving them into `migrating-trackers`, was dropped: `codescout-pika` and `prompt-hamsa` live in the `buddy` plugin, so it would make buddy's text depend on codescout-companion and need two releases at the end. The goal reads: no *permanent* text names the temporary skill.
- **The plan contract.** One `decision` entry in `runtime/runtime` per `box-layout` run, filed `open`, its body the plan table (source, shape, target box or `archive` or `no-box`, reason). It is closed `done` when every row is executed or rejected. No new readme field. A rejected box candidate keeps the binary's own form: a `decision` with `not_a_box: <topic>`. `migrating-trackers` Step 0.5 accepts the newest open plan entry when it is dated on or after the newest hygiene `sweep`; otherwise it runs `box-layout` again.
- **Order inside Step 0.5.** First `tracker-hygiene` moves its own flat log (its Phase 1 needs the box to file the sweep); then the sweep; then `box-layout`; then the loop over the plan, owned trackers that are still live included.
- **Box health after the era.** `tracker-hygiene` adopts HY-4: Phase 2 scopes the file detectors to flat files and the archive, and for each box runs `codescout box <key> check` and relays its findings without re-deriving them. Unused, misused and redundant boxes are `box-layout`'s findings, not hygiene's. Entry-level verify-open (D6, HY-5) stays v2.
- **The reader rule** of D3 and `layout_inventory.py` also counts the installed skills of the profile (`${CLAUDE_CONFIG_DIR:-$HOME/.claude}/plugins/cache/**/SKILL.md` and their `references/`) that name the path, because a repository grep cannot see them.

## Left to the builder

- The exact columns and output format of `layout_inventory.py`, and its test.
- The 60-day unused-box threshold and the reader rule's exclusions, measured on eduplanner-ui and claude-plugins.
- The split of `tracker-hygiene` text between `SKILL.md` and `references/`.
- The wording of every skill description, within "Use when ..." and the token budget.
