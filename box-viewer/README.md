# box-viewer

Claude Code mod. `/boxes` opens a pane that browses the codescout boxes and `docs/` and reads their Markdown files. The pane only reads: it never writes a file.

## Use

- `/boxes` opens the pane (or reloads it).
- The tree view has two roots:
  - **boxes**: box, then collection, then entry. A collection shows its lifecycle and its hot count. An entry shows its status, and a dim row means a status other than `open`.
  - **docs**: the folders and `.md` files of `docs/`, without `docs/boxes`.
- Press a folder, a box or a collection to open or close it. Press a file or an entry to read it.
- The reader view shows the file as Markdown, without the frontmatter. `back` returns to the tree with its state kept.
- `refresh` reads the boxes again and collapses the tree.

## Needs

- `codescout` on `PATH`. The box tree comes from `codescout box --json`. Without it the pane shows one error line, and the `docs` root still works.

## Develop

```bash
claude plugin test box-viewer       # unit tests and mounted pane tests
claude plugin validate box-viewer   # manifest, hooks and types
claude --plugin-dir box-viewer      # run a session with the mod loaded
```

Layout: `hooks/model.ts` holds the pure functions, `hooks/load.ts` the file and process calls (an `Io` object, so tests pass a plain one), and `hooks/register.tsx` the command, the state and the pane.

Design: `docs/superpowers/specs/2026-12-14-box-viewer-design.md`.
