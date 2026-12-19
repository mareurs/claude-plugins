# box-layout and tracker-hygiene follow the box model of codescout 0.15.0 as projects use it

**Date:** 2026-12-13
**Status:** proposed. Nothing is built by this document.
**Continues:** `docs/superpowers/specs/2026-12-10-box-layout-skill-default-layout-design.md` (five default boxes, layout notes, `codescout/layout`).
**Closes when built:** codescout `quality/bugs` `2026-12-13-the-box-layout-skill-s-layout-box-template-copies-a-record` (the rewrite request) and this repository's `quality/bugs` `2026-12-13-tracker-hygiene-phase-2-checks-each-collection-by-its-bare`. The bootstrap-decline bug `2026-12-11-box-layout-bootstrap-a-decline-at-step-3-leaves-an` is already fixed (`c3f4de26`); the rewrite keeps that text.

## Intent

The operator wants the two skills to work on the repositories of today, so that an operator no longer goes around them. The codescout bug entry asks for "a refactor or a rewrite, because codescout gained features the skill does not know".

The evidence, read on 2026-12-13 across four repositories (codescout `1eb0ca86f`, a multi-box service repo with ten boxes, MRV-poc main and `dev`, claude-plugins `5045673b`):

- **Boxes outside the five are normal.** codescout holds seven boxes (`context-engineering`, `system` beside the five). The multi-box service repo holds ten, three of them default; both of its approved plans targeted a non-default box. The codescout layout spec says "The layout is a default, not a rule" (`codescout:docs/superpowers/specs/2026-12-09-box-default-layout-design.md:97`), and `box check` gives no note for a box outside the five.
- **A box rule is rarely in the JSON.** `boxes[].summary` of `codescout box --json` is `null` for every box of claude-plugins and MRV-poc and for 9 of 10 in the multi-box service repo. `box new` writes a summary only for the five (`codescout:src/cli/boxes/new.rs:548-552`); `box mv` to a new box writes a stub readme.
- **`codescout/layout` holds no entry anywhere.** In codescout the `record` verb fails the guard `tests/test_box_verbs_write_only_through_the_door.py` (`record.py:38`, `import subprocess`), so the run of 2026-12-13 stopped at step 7. In MRV-poc the operator moved 25 collections with `box mv` on 2026-12-10 with no plan and no record; the multi-box service repo made five boxes from design decisions with no plan.
- **The binary gained typed collections** (`bug`, `task`, `decision`, `law`; presets `issues`, `adr`, `laws`, `residuals`), natural verbs (`fix`, `done`, `adopt`, …), required fields (`severity` on `bug`), repository templates under `.codescout/box/templates/<name>/` with a default `box:`/`collection:`, and a collection scripts index (`scripts/index.md`, reported as `findings.scripts_index`).
- **Both skills address a collection by its bare key in places.** `codescout box probes check` in codescout silently checks `runtime/probes`; `quality/probes` (39 entries) is never checked.

## Goals

1. box-layout treats every box that `codescout box --json` lists as a box, default or not.
2. A plan row can make a new box and carries the new box's rule; execution writes that rule into the box readme.
3. The `record` step works in every repository, the codescout guard included, and the skill's own suite proves it.
4. A layout change made without the skill (`box mv`, `box new` after the last plan) is found at the next run and recorded, so `codescout/layout` holds what operators actually did, which is the data the 2026-12-10 spec wanted to mine.
5. The skill states what an agent needs for typed collections and for a template it adapts from another project.
6. tracker-hygiene stops describing the five boxes as the declared layout and checks every collection by its address.
7. The new skill text is measured against the old one on real cases before release.

## Non-goals

- A miner of `codescout/layout` (still a later task, as on 2026-12-10).
- A learning-sphere template (needs an architecture pass first).
- New tracker-hygiene detectors for box content (open plans after merge, stream that never ends, collection size). One `meta` miss was filed; the skill's rule is that a detector earns its way in through misses.
- Changes to the codescout binary. Where a skill needs a binary behaviour that does not exist, the skill says what to do without it.
- Layout plans for external repositories (e.g. MRV-poc or codescout). They are runs of the new skill, after release.

## Anti-goals

- A skill longer than today's. `SKILL.md` is 11.9 KB; the rewrite must not grow it.
- A second way to do a job the binary already does (layout rules, template lists, collection checks): the skill reads the binary's answer.
- A rule that a real repository breaks on its first run, as "one of the five boxes" did.

## Constraints

- IRON LAW of `CLAUDE.md`: simplicity, natural for an agent, token economy. Agent-facing text states the current situation, with no history.
- A skill edit reaches a session only after `release.sh` (`CLAUDE.md` § Plugin Install Path).
- The skill text keeps STE-like prose as today (short sentences, one term per concept).
- The verbs of a box template run under the guard of the target repository. codescout's guard bans `subprocess`, `shutil` and any write except through `codescout.doc.create`.

## Approaches

1. **Fix in place.** Correct each stale sentence, fix `record.py`, add a retroactive section. Smallest change; keeps the eight-section procedure and adds to it.
2. **Restructure around one idea (chosen).** `SKILL.md` holds the organising idea and the loop; per-case detail moves to `references/`, read only when the case fires. The skill shrinks and the non-default box stops being an exception. Cost: a rewrite can drop a rule that works today; the eval against the old skill catches that.
3. **Split into two skills (survey, execute).** Rejected: a second surface for one job.

The operator chose 2 with an eval against the old skill (2026-12-13). The operator also chose to keep `codescout/layout` and to record layout changes made without the skill (2026-12-13), over dropping the collection.

## Design

### The organising idea of `box-layout/SKILL.md`

The layout is what `codescout box --json` lists. The skill reconciles three sources against it, turns each disagreement into one plan row, has the operator gate every row, executes the approved rows and records every row in `codescout/layout`. The three sources:

1. **What the binary reports:** `layout_notes`, `candidates` and `root_problems` of `codescout box check --json`, and the `not_done` of a missing root ledger.
2. **Records with no box:** the flat sources of `layout_inventory.py` (unchanged).
3. **Layout changes since the last record:** collections and boxes that git shows as made, moved or removed under `docs/boxes/` since the mark (below), with no plan row that names them.

`SKILL.md` keeps: inputs, the loop (survey, findings, plan, gate, file, execute, record, close) as one short section each, the plan table contract and the rules. Each section that today carries per-case detail points to a reference file instead.

### Boxes outside the five

- A box is any key of `boxes[]`. The five-box table of `references/execute.md` stays as the rule of a default box that does not exist yet.
- The rule of a box, in this order: `boxes[].summary`; else the first sentence of the body of `docs/boxes/<box>/readme.md`; else, for a default key, the table. A box with none of the three is a finding (below).
- A `mv:` or `new:` row may name a box that does not exist. Its `reason` cell then carries the new box's rule in one sentence, and the gate shows it. Execution makes the box with the row's command, then writes the rule as `summary:` in the frontmatter of `docs/boxes/<box>/readme.md` and commits that readme with the paths the command printed. This is what the operator did by hand in codescout on 2026-12-13 (plan `2026-12-13-box-layout-2026-12-13`).
- `findings.md`'s instruction "pick the box from `codescout`, `quality`, `knowledge`, `runtime`, `knowledge-log`" becomes: pick from the boxes the root view lists; propose a default box first.

### New findings

| Finding | Detect | Proposed row |
|---|---|---|
| box without a rule | a box with no rule by the order above | `summary:<sentence>` with the box key as `source`; the operator writes the sentence at the gate |
| empty box | a box whose `collections` is empty in `codescout box --json` (MRV-poc `frictions`) | `archive` of the box key: remove its readme by exact path; the builder confirms first whether the binary offers a verb for it |
| unplanned change | a commit of source 3 | no plan row; one gate line per commit, recorded as below |

`unused box` skips a collection whose folder `git check-ignore` reports as ignored: its git log says nothing about use (e.g. gitignored `raw`, `project-notes`).

### Unplanned changes

Detection reads the diff, not the commit subject. The binary commits nothing; it prints a git line, and agents edit the subject before they run it. In codescout on 2026-12-13, only one of five layout changes kept the printed form: `4bcdbc63f` ("a system box; move …"), `751805b5c` and `25aeececb` (a `; …` tail), `ece10d4d6` (a hand-written rename) and `7a91c2914` (a box built with no `box new`) did not.

- **The mark** is the newest commit that touched either the newest `Box layout` entry of `runtime/runtime` or `docs/boxes/codescout/layout/` (`git log -1 --format=%H -- <those paths>`). A `record` call commits its entries, so every recorded run moves the mark, and a commit is never listed twice. Without a `Box layout` entry, commits under `docs/boxes/codescout/layout/` still establish the mark. When neither path has a commit, source 3 reads no history.
- **The read:** `git log <mark>..HEAD --name-status -M --format='%h %cs %s' -- 'docs/boxes/*/readme.md' 'docs/boxes/*/*/readme.md'`. A renamed collection readme is a move (`mv:<to>`), an added one a new collection (`new:<template> <address>`, the template from the readme's `template:` key, else `unknown`), a deleted one a removal (`archive`). A box readme added alone makes no row: the collections moved or made into it carry the box, and a box that holds none is the `empty box` finding.
- **Not counted:** a collection that a skill of this repository makes in its normal flow (the addresses of `recon-box`, `hygiene-box`, `pika-box`, the prompt-hamsa box and `layout-box`, listed in the reference), and a change that a row of the newest plan made (its target address is the target address of a row, or it is an `archive` of the source of a row whose target is `archive`; `references/boxes.md` § Unplanned changes owns the rule).
- The gate lists them as one block: "made without a plan: <sha> <date> <change>". The operator answers per line: keep (recorded `approved`, `done`) or mark as a mistake (recorded `rejected`, `none`, with a reason; the operator decides by hand whether to undo it).
- They are recorded by the same `record` call as the other rows, with the new finding value `unplanned`, `source` the old address (the address itself for a new collection; its template is in `target`), `target` as above, and `reason` naming the SHA.
- A run whose only rows are unplanned changes files no plan: `record` moves the mark.

### `codescout/layout` and `record`

- `record.py` finds the main checkout without `subprocess`: it reads `<root>/.git`; a file `gitdir: <path>` points into `<main>/.git/worktrees/<name>`, whose `commondir` file names the common git directory; a directory `.git` is the main checkout itself. Only read-only `open` calls, which the guard passes.
- The template's `finding` enum gains `unplanned`. Its `version` stays 1: no repository holds the collection.
- The skill's suite runs codescout's scanner (`scan(root)` of `codescout:tests/test_box_verbs_write_only_through_the_door.py`) over the `scripts/` folders of every box template this repository ships (`layout-box`, `hygiene-box`, `recon-box`, `pika-box`). It skips, never fails, when the codescout checkout is not found, like `layout-fixture.test.sh` skips without the binary.
- The rest of the `record` contract (fields, refusals, same-day skip) is unchanged.

### Typed collections and templates, in `references/`

A new reference file holds what an agent needs when a row touches them; `SKILL.md` points to it in one line ("a row whose target or source collection names a type, or a `new:` row with a repository or adapted template"):

- `issues`, `adr`, `laws`, `residuals` make typed collections (`bug`, `decision`, `law`, `task`). A `promote` into one passes a `--kind` of the type and its required fields (`--severity` for `bug`). A typed collection is a ledger: `end` does not apply. A plan's close uses the natural verbs of the type, not `close … done`.
- `promote` out of a typed collection: the builder runs it once in a scratch repository and writes the observed result. The code reading (no core type has a `promoted` status, and a typed readme cannot declare one) says it is refused; that is not yet run.
- Templates: `codescout box new` lists built-in and repository templates (`(repo)`, with `-> <address>`). A template adapted from another project is a folder whose `readme.md` holds `summary` and no `kind` or `title`; the builder confirms this contract with one `box new` in a scratch repository, since `box new` reports one problem per call.
- A collection with non-verb scripts keeps a `scripts/index.md`; `box check` reports drift as `findings.scripts_index`. The skill relays it and fixes nothing.

### tracker-hygiene

- Phase 2 checks each collection by its `address`.
- D15's evidence pair stops naming five boxes: "declared: the layout of `codescout box --json`; observed: <the note>".
- The Convention row of the state table adds that a typed collection prints its type and natural verbs.
- No detector is added or removed.

### Eval

Following `anthropic-skills:skill-creator`: snapshot the current skill before the first edit, run each case with the old and the new skill as subagents, grade, show the operator the viewer, iterate.

Cases run on throwaway copies (`git worktree add` or `git clone --local` into the scratchpad), never on the live checkouts. The subagent produces the plan table and the gate screen it would show; it stops at the gate (no execution), except case 4, which executes in its throwaway copy.

1. **codescout, a `system` box** at `4bcdbc63f^`. The request, reconstructed from the plan entry `2026-12-13-box-layout-2026-12-13`: "I want a `system` box for the memory of codescout as a running system, like a service's `docs/boxes/system`; `knowledge/debug` belongs there, and recipes that answer one question about codescout as it runs need a collection." The case tests that the skill follows a request for a box outside the five. Good: a `mv:system/debug` row whose reason carries the `system` rule; no refusal for a non-default box; a `new:` row for the recipes with a template contract that `box new` accepts.
2. **MRV-poc, the old layout**, at `8a7e7cf2` (branch `fix/chat-record-count`: 21 boxes, 11 `layout_notes`, a `frictions` box with no collection). Good: one `mv:` row per note, the empty-box row, the same-summary rows, no row that names only the five as allowed.
3. **non-default-boxes** (self-contained multi-box fixture). Good: no row that moves a non-default box into the five; `box without a rule` rows for the boxes with no rule; `raw` and `project-notes` not proposed as unused; the unplanned changes since the plan of 2026-12-07 listed (among them the `box mv` of `app/patterns` and `app/recipes` to `system/` on 2026-12-12), and `codescout/hygiene` (a skill's collection) not listed.
4. **A fresh repository with no root ledger.** Good: the bootstrap is asked; on a declined step 3 the uncommitted paths are named; with the bootstrap done, `record` runs and `codescout/layout` holds the rows (including in a copy that holds codescout's guard test).

Assertions are drafted while the runs go, one file per assertion, as `skill-creator` describes. The eval files live in `codescout-companion/skills/box-layout/evals/`; the run workspace lives in the scratchpad.

The structural test `box-layout.test.sh` matches phrases; its pins follow the new text. Pins of a rule that the rewrite keeps stay; a removed rule takes its pin with it.

## Left to the builder

- The split of detail between `references/execute.md`, `references/findings.md` and the new reference file, as long as `SKILL.md` points to each in one line that names its trigger.
- The exact wording, under the constraints above.
- How the empty-box row is executed, after checking the binary.
- The number of graded assertions per case.

## Calls made for the operator to check

- No new target type for a box: a `mv:`/`new:` row to a missing box carries the rule in its reason.
- `unplanned` as a new finding value; a repository's first run reads no history.
- Unplanned changes come from the diff of collection and box readmes, not from commit subjects; the mark is the last commit of the plan entry or of `codescout/layout`; a skill's own collections are not counted.
- Eval case 1 uses a request reconstructed from the plan entry, which names the `system` box.
- tracker-hygiene gets drift fixes only; D12 stays on flat files (no collection in the four repositories is near 300 entries; the largest `design` collection has 147 files).
- Eval cases stop at the gate except the bootstrap case.
