# box-layout and tracker-hygiene follow the default layout, and box-layout keeps what it proposed

**Date:** 2026-12-10
**Status:** proposed. Nothing is built by this document. A builder check on 2026-12-10 raised eight questions; the answers are in this text.
**Continues:** the codescout repository's `docs/superpowers/specs/2026-12-09-box-default-layout-design.md` (five default boxes, `box mv`, layout notes in `box check`).

## Intent

The binary now knows a default layout: five boxes (`codescout`, `quality`, `knowledge`, `runtime`, `knowledge-log`), a default box per template, `codescout box mv`, and `layout notes` in `codescout box check`. Two skills of this repository still describe the layout before that change:

- `codescout-companion:box-layout` lists the binary's templates by hand (`SKILL.md:16`), has no finding for a layout note, takes any `<box>/<collection>` as a target, and has no step that moves a collection.
- `codescout-companion:tracker-hygiene` already names `codescout/hygiene` (`SKILL.md:63`, `:212`), but its box template does not name its default box, and its sweep ignores layout notes.

The operator also wants every proposal of `box-layout`, and what the operator did with it, kept in a place that can be mined later for a common denominator across projects. Today a rejected or deferred row is lost.

## Goals

1. `box-layout` takes the binary's layout notes as findings and proposes `codescout box mv` rows. The operator approves, changes, rejects or defers each row. Nothing moves without that answer.
2. `box-layout` proposes other optimizations it finds (its existing findings: unused, misused, redundant boxes, box candidates). Each is one row with the same gate.
3. `box-layout` records every row with the operator's decision in a new collection, `codescout/layout`, as structured fields, so a later run over several projects can count and compare.
4. `tracker-hygiene` reports layout notes in its sweep and points to `box-layout`. It moves nothing.
5. `hygiene-box` names its default box, so `codescout box new` makes it in `codescout` without an address.

## Non-goals

- A miner. The entries are shaped for one; the miner is a later task (the `export-feedback` skill already reads boxes).
- Layout plans for external repositories (e.g. report-poc). They are runs of the new `box-layout`.
- A second layout engine. The binary detects (`layout_notes`); the skill does not re-implement its three rules.
- `box:` keys for the other skill templates (`recon-box`, `pika-box`, `prompt-hamsa`). One follow-up.

## Anti-goals

- A skill that moves a collection the operator did not approve, row by row.
- A record that hides a rejected or deferred row. Those are the rows a common denominator needs most.

## Constraints

- IRON LAW of the codescout repository: the change adds a surface (one collection, two verbs, `record` and `check`, and one template folder). It costs "one model and one method per job" and "token economy". It is worth it because the mining needs fields, not prose. The skill text must shrink where the binary now answers (the template list, the layout rules), so the net cost to a reader is small.
- The skill text states the current situation only: no history ("was", "formerly").
- Every text of the repository is English.
- The skill folders ship templates as folders (`recon-box`, `hygiene-box`); the new one follows the same shape: `readme.md`, `scripts/`, a test per verb.
- The binary on the machine must already read `box:` and `collection:` in a template readme (it does since 2026-12-09, `codescout 0.15.0`).

## Approaches

**A. A new collection `codescout/layout`, one entry per proposed row (chosen).** The skill ships a template folder `layout-box`. Fields carry the finding, the move and the decision. Cost: one collection and one template.

**B. Reuse `quality/frictions` and `runtime/runtime`.** No new surface, but a rejected row has no home and layout data mixes with tool frictions.

**C. One entry per run, the table in the body.** One write, but a miner must parse a table.

The operator chose A on 2026-12-10.

## Design

### The collection `codescout/layout`

A ledger (it never ends). The template folder is `codescout-companion/skills/box-layout/layout-box/`:

- `readme.md` with `box: codescout`, `collection: layout`, `lifetime: ledger`, `commit: new-entries`, `entry_kinds: [proposal, friction]`.
- `proposal`: one entry per row of a plan. Fields:
  - `project`: the repository name.
  - `finding` (enum): `layout-note`, `homeless`, `unused`, `misused`, `redundant`, `candidate`, `no-box`, `other`.
  - `source`, `target`: the collection address or source path, and the target. A target is `<box>/<collection>` (an existing collection takes the records, the plan's own first form) or starts with `mv:<box>/<collection>`, `new:<template> <box>/<collection>`, `summary:<new first sentence>`, `archive` or `no-box`. (The names avoid `from` and `to`, which are Python keywords in a verb.)
  - `decision` (enum): `approved`, `changed`, `rejected` or `deferred`. For `changed`, `target` holds the operator's target and `proposed_target` holds the skill's.
  - `outcome` (enum): `done`, `refused` or `none`. `none` is for a row that was not executed (rejected, deferred, or a run that stopped).
  - The body holds the operator's reason in the operator's own words, one line.
  - The readme declares the enums, so the binary refuses a value outside them. `check` adds only what the readme cannot say: a `proposal` has all of `project`, `finding`, `source`, `target`, `decision`, `outcome`, and its `target` is `<box>/<collection>` or starts with one of the five prefixes. `record` applies the same rule. Its default `project` is the name of the main checkout, also from a linked worktree.
- `friction`: the skill or the binary cost calls. Its body follows the `frictions` collection's form (what happened, what was done).
- Statuses: `open` (recorded), `mined` (terminal, a later miner sets it), `dropped` (terminal). `initial_status: open`, `key_style: dated`, `hot_cap: 12`.
- The verb `record` (`scripts/record.py`, test `scripts/tests/test_record.py`) reads the decided table from stdin and files one `proposal` per row in one call. It writes through `codescout.doc.create`, the one write door that the `frictions` verb `note` uses. The title of an entry is `<project>: <finding> <source>`. A live entry with the same title that was filed today (the UTC date in the prefix of its dated key) is skipped and named in the output, so a retry on the same day files nothing twice. An older live entry with the same title does not block: a row that is proposed and deferred again on a later day is a new entry, and the repeat is the signal that a miner needs.

The skill makes the collection at its first run: `codescout box new <skill dir>/layout-box --title "Layout proposals"`, then the commit lines the command prints (the same pattern as `recon-box`).

### `box-layout/SKILL.md`

- **Inputs:** read the template list from `codescout box new` instead of naming it. Add `codescout box check` `layout notes` (JSON key `layout_notes`).
- **Findings:** one new row, `layout note`: detect a line of `layout notes`; proposed row `mv:<box>/<collection>`, the target taken from the `codescout box mv` text of the note. The notes of the binary are a JSON array of text lines. Two shapes carry a target: `<a> repeats its box name; move it: codescout box mv <from> <box>/<name>` (the skill picks the box from the five) and `<a> is a skill's collection; move it: codescout box mv <from> <to>` (the target is given). The third, `<list> carry the same summary; edit the readme of each`, names no target: it makes one row per collection of the list, with the target `summary:<new first sentence>` that the operator writes at the gate. All three have the finding `layout-note`.
- **Target choice:** a `mv:` or `new:` row names one of the five boxes. The skill reads each box's one-line rule from `codescout box --json` (the box readme `summary`) and shows the rule beside the row, so the operator sees why.
- **Plan grammar:** the target gains `mv:<box>/<collection>` and `summary:<new first sentence>`. The other targets are unchanged. The `Box layout` plan in `runtime/runtime` keeps listing the approved rows only; an `mv:` row counts as executed when its target collection exists (`codescout box mv` rewrites the source cell of the row in the filed plan to the target, so the source never reads as gone; `record` takes each `source` from the table decided at the gate, never from the filed plan), and a `summary:` row when the first sentence of the readme body is the new one.
- **Gate:** unchanged, and the existing `Not a box` decision stays.
- **Execute:** a `mv:` row runs `codescout box mv <from> <to>` as a dry run, shows the places it lists "by hand", asks nothing more (the row is approved), then runs `--apply`. The skill then fixes the "by hand" places that cite this repository's own collection (a script, a CI file, a test), leaves a place that models another project (a fixture) and says which it left, and runs the commit line the command prints with the project's trailer. It runs `codescout box check` after each move. A `summary:` row edits the first sentence of the readme body and commits it.
- **Record:** once, after Execute and before Close, the skill runs `record` with the whole decided table: every row, with its `decision` and its `outcome` (`done`, `refused` when `box mv` refused, `none` for a row that was not executed: rejected, deferred, cut off, or an approved flat-file `archive`). A run that stops early records the rows it has.
- **Close:** unchanged, plus `codescout box codescout/layout check`.

### `tracker-hygiene`

- `SKILL.md` Phase 3 gains one read-only detector, **D15** `layout-note`, confidence `high` (the binary decides). Its input is the `layout_notes` of the top-level `codescout box check --json`, which Phase 2 then also runs. A sweep lists the notes in its findings table and says "run `box-layout`". It writes no move and no record. The detector text lives in `references/layout-notes.md`; `SKILL.md` gets one table row.
- The size cap of `tracker-hygiene/SKILL.md` stays 15360 bytes (124 left today) and the cap of `box-layout/SKILL.md` stays 12288 (1184 left). No cap is raised: text moves into `references/` when it does not fit. D15 needs about 240 bytes in `tracker-hygiene/SKILL.md` (a table row of about 126 bytes, a Phase 2 line of about 111 bytes, and `D15` in the every-sweep sentence), against 124 free. The builder therefore moves about 120 bytes of existing text into `references/` in the same change. `box-layout/` has no `references/` folder yet; the builder makes it. The cap test of `box-layout` is `-lt 12288`, so 1183 bytes are free, not 1184.
- `hygiene-box/readme.md` gains `box: codescout` and `collection: hygiene`. The sweep entry template does not change.
- `session-start.mjs` and `hooks/session-start.test.sh` keep reading both `codescout/hygiene` and the older `hygiene/hygiene`. `hygiene-box/scripts/tests/test_check.py` moves to `codescout/hygiene`: the verb runs in the new address.

## Tests

- `box-layout.test.sh`: the text names no template that the binary does not list; the plan grammar holds `mv:`.
- A new fixture repository on the old layout (a box per collection, one repeated box name, one skill collection outside `codescout`, two identical summaries): the survey yields one row for each note. The test runs the real `codescout` binary and prints `SKIP` with the reason when none is found (the pattern of `tests/test-frictions-box.sh`).
- `test_record.py`: a decided table files one entry per row, each field set, `decision` outside the vocabulary refused, a second `record` of the same plan files nothing twice.
- `tracker-hygiene.test.sh`: a repository with layout notes yields the finding, and the sweep writes no move.

## Left to the builder

- The stdin format of `record` (a table or JSON lines).
- Whether `proposed_target` is a field or a body line.
- The text split between `SKILL.md` and `references/` that keeps both caps.

## Calls of the author (check them)

- A rename is a `summary:` row, not a separate finding (the identical-summaries note gives no target).
- `record` runs once, after Execute, with `decision` and `outcome` together.
- The caps stay; the builder frees bytes by moving existing text of `SKILL.md` to `references/`, because the new text alone does not fit in the 124 bytes of `tracker-hygiene` (measured 2026-12-10).
- The new detector is `D15` and runs every sweep.
- The field names are `source` and `target`, not `from` and `to`.
