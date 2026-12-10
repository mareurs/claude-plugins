# Task 1 report: the `layout-box` template folder

## Made
`codescout-companion/skills/box-layout/layout-box/readme.md` (only file). Frontmatter: `box: codescout`, `collection: layout`, `lifetime: ledger`, `version: 1`, `commit: new-entries`, `summary`, `entry_kinds: [proposal, friction]`, scalar fields `project`, `source`, `target`, `proposed_target`, enum fields `finding`, `decision`, `outcome` (values verbatim from the constraints), statuses `open` (initial) / `mined` / `dropped`, `key_style: dated`, `hot_cap: 12`. Body: heading `# {title}`, one sentence, "What goes here" list, "How an entry ends".

## Deviations from the brief
- `summary` is shortened: the binary refuses a summary over 100 characters (first run printed `NOT DONE ... summary must be one non-empty line of at most 100 characters`). Now: "the proposals of the box-layout skill with the operator's decision, to count across projects" (92 chars).
- Added `version: 1`: the binary otherwise notes "the template layout-box has no version; taken as 1".

## Step 2 output (temp git repo in scratchpad, `.gitignore` with `/.codescout/derived.db*` committed)
```
created docs/boxes/codescout/layout/readme.md from template layout-box
made the box codescout (title "Codescout"); change its title in docs/boxes/codescout/readme.md
open it:    codescout box codescout/layout
...
check: codescout/layout (docs/boxes/codescout/layout). Scope: this collection folder and the names of the box's scripts; for its decisions, the documents they cite in other folders.
no findings.
notes (1):
- template layout-box not found; the readme is read as written
```
Box landed at `docs/boxes/codescout/layout/` with no address given. The final run (with `version: 1`) printed no version note.

## Commit
31db598c feat(box-layout): the layout-box template folder for codescout/layout

## Self-review
- No `from`/`to`; enum values match the constraints exactly; English, current-state text.
- Not verified here (later tasks): that the binary rejects an out-of-enum value on `doc.create`.

## Concerns
- The `check` note "template layout-box not found" appears because the temp repo has no template folder; harmless.
- The 100-character summary limit is a binary rule the spec and plan text do not state; later tasks quoting the summary should use the shortened one.
