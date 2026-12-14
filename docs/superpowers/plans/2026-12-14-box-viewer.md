# box-viewer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Claude Code mod whose `/boxes` command opens a pane with a tree (the codescout boxes and `docs/`) and a Markdown reader.

**Architecture:** Three small files under `hooks/`. `model.ts` holds pure functions (frontmatter, tree nodes, visible rows). `load.ts` does the IO through `$.process.run`, `$.fs.list` and `$.fs.read`. `register.tsx` wires the command, the pane state (atoms) and the `ui.render` hook.

**Tech Stack:** Claude Code mod API (`claude-code`, `claude-code/testing`), TSX, `claude plugin validate`, `claude plugin test`.

**Spec:** `docs/superpowers/specs/2026-12-14-box-viewer-design.md`

## Global Constraints

- Read-only: the mod never writes a file and never calls a `codescout` verb except `codescout box --json`.
- Names: folder `box-viewer`, slash command `boxes`, pane id `boxes`.
- The `docs` root skips `docs/boxes`, shows folders and `.md` files only, and never descends into a symbolic link.
- An entry whose status is not `open` is drawn dim. The mod holds no list of box rules.
- No agent-facing text: no hook output, tool or skill.
- Repository rules: write every text in English; `git add` explicit paths; never bump a version by hand (`./scripts/release.sh`).
- Work folder until Task 5: `/home/marius/.claude-stef/dev-mods/ac36b415-1691-4610-8965-066fdaba4001/box-viewer/` (called `$MOD` below). Types for the API: `/home/marius/.cache/cc-tmp/claude-1000/bundled-skills/2.1.346/5d5bcd4d9e9d401a6e5e4c7932b69229/plugin-authoring/types/claude-code.d.ts`.

## Review Focus

1. `codescout` is missing, exits non-zero, or prints invalid JSON: the Boxes root shows one error line and the docs root still works. (Task 3)
2. An entry has no frontmatter, or an unterminated `---`: the title is the first `# ` heading, else the file name; the body is the whole text. (Task 2)
3. A collection `dir` is missing on disk or holds no `.md`: an empty node, no crash. (Task 3)
4. A file is longer than the 100,000 characters that `Markdown` draws: the reader cuts it and says so. (Task 2)
5. A collection whose `box` is not in `boxes` (such as `claude-mod-session-log`) appears at the top of the Boxes root, not lost. (Task 2)

---

### Task 1: Skeleton that validates

**Files:**
- Create: `$MOD/.claude-plugin/plugin.json`, `$MOD/hooks/hooks.json`, `$MOD/hooks/register.tsx`, `$MOD/types/index.d.ts`

**Interfaces:**
- Produces: the state contract `PluginState['box-viewer']` = `{ expanded: Shaped<string[]>; selected: Shaped<string | null>; children: Shaped<Record<string, TreeNode[]>>; roots: Shaped<TreeNode[]>; error: Shaped<string | null>; doc: Shaped<{ path: string; text: string } | null> }`, and the type `TreeNode` (below), both in `types/index.d.ts`.

```ts
export type TreeNode = {
  id: string            // unique: the path, or `box:<key>`
  label: string
  kind: 'box' | 'collection' | 'dir' | 'file'
  path?: string         // collection dir, directory, or file path, relative to the repository
  note?: string         // `stream, 3 hot`, or an entry's status
  dim?: boolean
}
```

- [ ] **Step 1:** Write `plugin.json` (`name: box-viewer`, `version: 0.1.0`, description, `types: ./types/index.d.ts`, author and license as in `hint-echo/.claude-plugin/plugin.json`), `hooks.json` (`{ "modules": ["./register.tsx"] }`) and `types/index.d.ts` with the contract above.
- [ ] **Step 2:** Write `register.tsx` with `export const register: Register = on => {}` and the imports it needs.
- [ ] **Step 3:** Run `claude plugin validate $MOD`. Expected: no error.

### Task 2: Pure model

**Files:**
- Create: `$MOD/hooks/model.ts`, `$MOD/tests/model.test.ts`

**Interfaces:**
- Consumes: `TreeNode` from `../types`.
- Produces (all exported from `model.ts`):
  - `parseEntry(text: string): { title: string | null; status: string | null; body: string }`
  - `entryNode(path: string, text: string): TreeNode`
  - `boxNodes(json: { boxes: { key: string; title: string }[]; collections: { box: string | null; address: string; key: string; lifecycle: string; hot: number; dir: string }[] }): TreeNode[]`
  - `dirNodes(entries: { name: string; kind: string; isLink: boolean }[], parent: string, skip: readonly string[]): TreeNode[]`
  - `visibleRows(roots: TreeNode[], children: Record<string, TreeNode[]>, expanded: ReadonlySet<string>): { node: TreeNode; depth: number }[]`
  - `clipForReader(text: string, max?: number): string` (default `max` 100000)

- [ ] **Step 1: Write failing tests** in `tests/model.test.ts`:
  - `parseEntry` on the hygiene entry shape (`---\nkind: entry\nstatus: open\ntitle: HY-2 — The doctor…\n---\n\nbody`) returns `status: 'open'`, the title, and a body that starts at `body` (no frontmatter).
  - `parseEntry('# Heading\ntext')` returns `title: 'Heading'`, `status: null`, the whole text as body. An unterminated `---` gives the same.
  - `entryNode('docs/boxes/a/b/x.md', …)` is `dim` when the status is `closed` and not dim when `open`; a file named `readme.md` has the label `readme`.
  - `boxNodes`: a collection with `box: 'quality'` sits under the `quality` node with the label `bugs` and the note `ledger, 5 hot`; a collection whose `box` is `null` or not in `boxes` is a top-level `collection` node.
  - `dirNodes`: directories first, then `.md` files, each group sorted by name; a symbolic link, a non-`.md` file and a path in `skip` are left out.
  - `visibleRows`: a collapsed node gives its own row only; an expanded one adds its `children` rows at `depth + 1`.
  - `clipForReader('x'.repeat(100001))` is shorter than the input and ends with a line naming the cut (`… cut at 100000 characters`); a short text comes back unchanged.
- [ ] **Step 2:** Run `claude plugin test $MOD`. Expected: FAIL (`model.ts` missing).
- [ ] **Step 3:** Implement `model.ts`. Frontmatter is the block between a first line `---` and the next line `---`; read only flat `title:` and `status:` lines and strip surrounding quotes. Entries inside a collection list `readme` first, then newest name first.
- [ ] **Step 4:** Run `claude plugin test $MOD`. Expected: PASS.

### Task 3: IO layer

**Files:**
- Create: `$MOD/hooks/load.ts`, `$MOD/tests/load.test.ts`

**Interfaces:**
- Consumes: `boxNodes`, `dirNodes`, `entryNode` from `./model`; `$` of type `Plugin$` from `claude-code`.
- Produces:
  - `loadRoots($): Promise<{ roots: TreeNode[]; error: string | null }>`: the Boxes nodes from `codescout box --json` (`$.process.run(['codescout','box','--json'])`) plus a `docs` directory node (`id: 'docs'`, `path: 'docs'`). On a non-zero exit or invalid JSON, `roots` holds only the `docs` node and `error` is `codescout box --json failed: <first line of stderr, else the exit code>`.
  - `loadChildren($, node: TreeNode): Promise<TreeNode[]>`: for a `collection`, list `node.path` with `$.fs.list` and read each `.md` with `$.fs.read` into `entryNode`; for a `dir`, `dirNodes(await $.fs.list(path), path, ['docs/boxes'])`. A missing directory gives `[]`.
  - `loadDoc($, path: string): Promise<string>`: `$.fs.read(path)` then `parseEntry`, returning a Markdown string that starts with `# <title>` and a line `status: <status>` when the status exists, then the body, passed through `clipForReader`.

- [ ] **Step 1: Write failing tests** with the engine standing in through `on(...)` hooks as in `examples/pane.test.tsx` (hook names for `process.run`, `fs.list` and `fs.read` are in the API types):
  - `codescout` exits 1 with stderr `not found`: `loadRoots` gives `error` starting `codescout box --json failed: not found` and a `roots` list holding the `docs` node only.
  - Invalid JSON on stdout gives the same shape of error.
  - `loadChildren` of a collection whose `$.fs.list` rejects (missing) returns `[]`.
  - `loadChildren` of `docs` never returns `docs/boxes`.
  - `loadDoc` of a file with frontmatter returns text starting `# <title>`, then `status: open`, and no `kind:` line.
- [ ] **Step 2:** Run `claude plugin test $MOD`. Expected: FAIL.
- [ ] **Step 3:** Implement `load.ts` as specified. Catch the rejections of `$.fs.*` and `$.process.run` and map them to the results above.
- [ ] **Step 4:** Run `claude plugin test $MOD`. Expected: PASS.

### Task 4: The pane

**Files:**
- Modify: `$MOD/hooks/register.tsx`
- Create: `$MOD/tests/pane.test.tsx`

**Interfaces:**
- Consumes: `loadRoots`, `loadChildren`, `loadDoc` from `./load`; `visibleRows` from `./model`; the state contract of Task 1.
- Produces: the command `boxes`; the pane `boxes`.

- [ ] **Step 1: Write failing tests** in the style of `examples/pane.test.tsx` (mount the pane with `$.ui.mount`, `find`, `press`):
  - With `loadRoots` stubbed to `Boxes: quality ▸ bugs` and `docs`, the pane shows a button for `quality` and a button for `docs`.
  - Pressing the `docs` button expands it and shows its children; pressing it again collapses it.
  - Pressing a `file` row switches the pane to the reader: the path in the header, the text in a `Markdown` element, and a `back` button. Pressing `back` returns to the tree with the same rows expanded.
  - When `error` is set, one dim `Text` shows it above the tree, and the `docs` button still works.
  - The refresh button (tree view) reloads the roots and clears `children`.
- [ ] **Step 2:** Run `claude plugin test $MOD`. Expected: FAIL.
- [ ] **Step 3:** Implement. `session.start` registers the command `boxes` (description: `Browse the codescout boxes and docs/ in a pane`). A `command.run` hook for `boxes` loads the roots into the atoms, calls `$.ui.open({ id: 'boxes', title: 'Boxes', focus: true })` and returns `{ text: 'Boxes pane opened.' }`. A `ui.render` hook for `{ component: 'Pane', requestId: 'boxes' }` draws one column with a fixed header and one `Box` with `overflowY="scroll"` under it. The types allow one scroller per tree and nothing beside it, so the pane has two views and shows one: the tree view and the reader view (`doc` is set). The header holds the refresh `Button` in the tree view and the path with the `back` `Button` in the reader view. The tree view draws a `Button` row per `visibleRows` entry (key = node id, indent by depth, `▸`/`▾` marker for `box`, `collection` and `dir`, note and `dim` from the node). The reader view draws `Markdown` with `text` from `doc`. Pressing a `collection` or `dir` toggles `expanded` and loads `children` once; pressing a `file` calls `loadDoc` and stores `doc`; `back` sets `doc` to `null`.
- [ ] **Step 4:** Run `claude plugin test $MOD` and `claude plugin validate $MOD`. Expected: PASS and no error.
- [ ] **Step 5:** Smoke test in this session: end the turn so the mod loads, run `/boxes`, open one entry and one `docs` file, press refresh. Report what the pane showed, at the width of this terminal.

### Task 5: Move into the repository

**Files:**
- Create: `box-viewer/` (the contents of `$MOD`, plus `box-viewer/README.md`)
- Modify: `.claude-plugin/marketplace.json`

**Interfaces:**
- Consumes: the finished mod of Task 4.

- [ ] **Step 1:** Copy `$MOD` to `box-viewer/` (without any `.claude-plugin/types/` the engine wrote). Write `README.md`: what `/boxes` shows, the two roots, read-only, and the one dependency (`codescout` on `PATH`).
- [ ] **Step 2:** Add an entry for `box-viewer` after `hint-echo` in `.claude-plugin/marketplace.json` with `source: ./box-viewer`, no `version` field, `category: ui`, keywords `mod`, `boxes`, `markdown`.
- [ ] **Step 3:** Run `claude plugin validate box-viewer`, `./scripts/check-versions.sh` and `./tests/run-all.sh`. Expected: all pass. If `check-versions.sh` or `run-all.sh` need a new line for the plugin, add it the way they list `hint-echo`.
- [ ] **Step 4:** Commit by exact paths: `git add -- box-viewer .claude-plugin/marketplace.json <any script touched>` then `git commit -m "feat(box-viewer): a pane that browses the boxes and docs/"`.
- [ ] **Step 5:** Do not release. Tell the operator that `./scripts/release.sh box-viewer` installs it in the profiles, and wait for the ask.
