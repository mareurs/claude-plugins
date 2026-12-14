# box-viewer: a pane that browses the boxes and the docs

Status: design, awaiting approval. Date: 2026-12-14.

## Intent

The operator wants to see the codescout boxes and read their entries without asking the agent and without `cat`. The entries are Markdown files. A Claude Code mod can keep a pane beside the chat, so the viewer lives there.

## Goals

- `/boxes` opens a pane with two views, one at a time: the tree and the reader. A press on a file opens the reader, and a `back` button returns to the tree with its state kept. (One column, because a scrolling `Box` in a pane allows nothing beside it.)
- The tree has two roots:
  - **Boxes**: box, then collection, then entry. A collection shows its lifecycle and its hot count. An entry shows its title and its status.
  - **docs**: the folders and the `.md` files of `docs/`, except `docs/boxes`, which the Boxes root already shows.
- Pressing an `.md` file or an entry draws it in the reader with the `Markdown` element. The reader strips the frontmatter and shows the title and the status above the body.
- The pane is read-only.

## Non-goals (this version)

- Editing, filing or closing an entry.
- Following `[[entry-key]]` links between entries. Links with `http:`, `https:` and `file:` work, as the `Markdown` element draws them.
- Search, a file watcher, and files other than `.md`.

## Anti-goals

- A second model of the boxes. The viewer must not copy the rules of a box (lifecycle, hot cap, what is terminal). It shows what `codescout box --json` says.
- Any text for the agent. The mod adds no hook output, no tool and no skill, so it costs no agent tokens.

## Constraints

- The mod uses only `$.process.run`, `$.fs.list`, `$.fs.read`, `$.ui` and `$.command`. It has no DOM and no Node.
- A pane that the person opens seats at any width. The mod does not depend on the 144-column rule.
- `codescout` may be missing or old. The mod shows the error in one line and keeps the docs root working.

## Approaches

1. **All through the CLI.** One source of truth, but the entry list exists only as text, so the mod parses text that may change.
2. **All through files.** No CLI dependency, and it is a real explorer, but it copies the box rules and must parse a file for each status.
3. **Hybrid (chosen by the operator).** The box tree comes from `codescout box --json`. The entries of a collection come from `$.fs.list(dir)`, where `dir` is in that JSON. The status and the title come from the frontmatter. The `docs` root comes from `$.fs.list`. The cost is two data paths.

## Decisions

Decided by the operator: the pane (not a terminal command or a web page), the hybrid data path, and `docs/` as the whole explorer root.

Calls of the author (mark each as open to change):

- Name: folder `box-viewer/` at the repository root, beside `hint-echo/`. The slash command is `/boxes`. The pane id is `boxes`.
- Data is read when the pane opens and when the person presses a refresh button. There is no watcher.
- The tree shows every entry. Entries whose status is not `open` are dim. This avoids a second list of "terminal" statuses in the mod.
- The `docs` root shows folders and `.md` files only. The 125 other files of `docs/` stay hidden.
- Development first goes in the session's mod folder. The folder moves into the repository after the operator has used it.

## Left to the builder

- Tree navigation: use `Select` or `Button` rows, whichever gives arrow keys and mouse in the terminal. Verify in the types.
- Frontmatter parsing: a small pure function with a test. Entries use `status` and `title`; a file without frontmatter shows its first heading.
- Tests: `*.test.tsx` in the style of the example `pane.test.tsx`, run with `claude plugin test`.
- Registration: follow how `hint-echo` is registered, and run `claude plugin validate`.
