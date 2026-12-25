# Boxes: rules, typed collections, templates, unplanned changes

This file holds what `SKILL.md` needs for a box outside the five, a typed collection, a template, a scripts index and a layout change made without a plan. Each quoted refusal is the output of codescout 0.15.0; a refusal (`NOT DONE`, exit 2) writes nothing.

## The rule of a box

Use [The rule of a box](../SKILL.md#the-rule-of-a-box) in the Findings step for the lookup.

`boxes[].summary` is the `summary:` line of the box readme's frontmatter. The binary does not read the body: a box readme with a body sentence and no `summary:` line lists `"summary": null`.

## A row to a new box

A `mv:` or `new:` row may name a box that `boxes[]` does not list. Its `reason` cell then carries the rule of that box in one sentence, and the gate shows it.

Execute the row's command (`references/execute.md`). `codescout box mv <from> <to> --apply` and `codescout box new` make `docs/boxes/<box>/readme.md` and name it in the git line they print. For a key outside the five, that readme holds `kind: box` and `title:` and no `summary:`. Add the line `summary: <the rule>` to its frontmatter, then run the printed git line.

## Typed collections

The templates `issues`, `adr`, `laws` and `residuals` make typed collections, of type `bug`, `decision`, `law` and `task`. `codescout box <address>` prints the type and its verbs, for example `type: bug (verbs: fix, mitigate, take, wontfix)`.

- A promote into a typed collection passes `--kind` (a kind the target lists) and each field the type requires; without `--kind` the entry takes the type's kind (`bug`), also when the source entry is a `friction`. Use the kinds, fields and values its card (`codescout box <address>`) lists; a required field is marked `*`, as `severity*`. A missing field refuses and names the values the readme allows, for example: `NOT DONE — the target fields are invalid: field "severity" is required by the collection readme and the entry has none (one of "high", "med", "low")`.
- A promote out of a typed collection refuses: ``NOT DONE — box `quality/bugs` does not declare the status `promoted`, so an entry cannot be promoted out of it``. The line `promoted: terminal` it asks for breaks the readme: `` `statuses` belongs to the type, and the readme names bug, delete `statuses` ``. So a merge or refile takes a typed collection as target only, never as source.
- A typed collection is a ledger, so it gets no `archive` row: `` NOT DONE — `quality/bugs` is a ledger, and a ledger has no end ``.
- An entry of a typed collection closes with a verb of its type (`fix` reads as `close <entry> fixed`). `close <entry> done` refuses: `` NOT DONE — `done` is not a status that box `quality/bugs` declares ``.

## Templates

`codescout box new` lists the templates: the built-in ones, and the repository's own from `.codescout/box/templates/<name>/`, marked `(repo)`. `-> <address>` is a template's default address. A row names a listed template by name or a skill template by its folder path.

| Owning skill | Folder within the skill |
|---|---|
| `buddy:codescout-pika` | `pika-box` |
| `buddy:prompt-hamsa` | `box` |
| `codescout-companion:box-layout` | `layout-box` |
| `codescout-companion:reconnaissance` | `recon-box` |
| `codescout-companion:tracker-hygiene` | `hygiene-box` |
| `codescout-companion:transcripts-miner` | `transcripts-box` |

A template folder holds `readme.md`, and may hold `scripts/`. Its frontmatter holds `summary`, `lifetime`, and for a template with no `type:`, `entry_kinds`, `statuses` and `initial_status`. It holds no `kind` and no `title`: `box new` writes them. A collection readme copied from another project breaks this contract. Write the whole contract into the frontmatter at once: `box new` refuses one check per call, as `NOT DONE — the bundle <folder> is broken: <problem>; fix it in its folder`, and the row's command succeeds when it prints `created`. The problems it names:

- `` `kind` is not allowed in a template: the caller gives the title, and `box new` writes `kind` and the rest ``
- `` `title` is not allowed in a template: the caller gives the title, and `box new` writes `kind` and the rest ``
- `` `summary` is required: one line saying what the template is for ``
- `` `lifetime` is required: stream, ledger or scratch ``
- `` required key `entry_kinds` is missing | required key `statuses` is missing | required key `initial_status` is missing ``

## Scripts index

A collection whose `scripts/` folder holds scripts that are not verbs (`.sh`, `.ts`, `.js`, `.mjs`, `.cjs`) keeps a `scripts/index.md` with one line per script. `codescout box <address> check --json` lists each gap in `scripts_index`, for example `docs/boxes/system/w/scripts: holds 1 script and no scripts/index.md; add docs/boxes/system/w/scripts/index.md with one line per script: …`. The root `codescout box check --json` does not list it. Run the collection's check for each collection with a `scripts/` folder, show each line below the plan table, and fix nothing.

## Unplanned changes

An unplanned change is a collection made, moved or removed under `docs/boxes/` with no plan row. List them:

```bash
python3 <skill dir>/layout_changes.py <repo> --json
```

`<repo>` is the top level of the checkout; any other path exits 2 with the reason on stderr. It prints `{"mark": "<sha>" | null, "through": "<sha>" | null, "changes": [...]}`, oldest first. `through` is the HEAD used for the survey. Each change has `sha`, `date`, `subject`, `source` and `target`. `target` is `mv:<box>/<collection>`, `new:<template> <box>/<collection>` (template `unknown` when the readme has no `template:` line) or `archive`. `source` is the old address; for a made collection, the address itself. A collection may sit in group folders (`<box>/<group>/<collection>`); its address is the folders from the box to the collection, joined by `/`.

The mark comes from the committed review checkpoint. Until the first checkpoint, the first commit that touched a layout plan or the layout ledger establishes the baseline. This can replay old changes in existing repositories. With no baseline the scan lists no changes.

It reads the diff of the collection readmes, never the commit subjects. It leaves out the collections of the skills: `codescout/recon`, `codescout/hygiene`, `codescout/pika`, `codescout/prompt-hamsa` and `codescout/layout`. It does not see a rename made in a merge commit. Git can pair the deletion of a readme and the addition of an identical readme as a rename. The scan also pairs one deletion and one addition in the same commit when their collection names match. Check the SHA at the gate if either case could be a separate removal and creation.

Before the gate, drop a change that a row of the newest plan entry made: its target address (the `mv:` address, or the address of `new:`) is the target address of a row, or it is an `archive` of the `source` of a row whose target is `archive`. A change to an address that the plan only mentions stays. The gate shows the rest as one block, one line per change:

```text
made without a plan: <sha> <date> <source> -> <target>
```

Ask the operator about each line and file one `record` row per change. Use finding `unplanned`, put the full `sha` in `change_sha`, and copy `source` and `target` as listed. A kept change gets decision `approved` and outcome `done`. A mistake gets decision `rejected` and outcome `none`, with the operator's explanation in `reason`. The operator decides whether to undo it by hand. Separate changes keep separate entries even if they share a source. Retrying the same event keeps its existing verdict.

If an existing layout collection refuses `change_sha`, reconcile its local `scripts/record.py` with the shipped `layout-box` template before retrying. Preserve local edits and obtain the operator's approval for the refresh.

Once every unplanned change through the surveyed snapshot has been accounted for and all required records have been filed, save that snapshot as the checkpoint. Use the `through` value from Survey, which can precede the current HEAD.

```bash
python3 <skill dir>/layout_changes.py <repo> --checkpoint <through>
```

Commit the checkpoint path printed under `docs/boxes/codescout/layout/files/`. Commit any pending ledger records first. An interrupted or refused recording leaves the previous checkpoint in force. A run whose only rows are unplanned changes uses the same checkpoint procedure without filing a plan.
