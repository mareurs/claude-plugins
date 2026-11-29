# code-status

A Claude Code mod that draws the status line in code mode, where a `statusLine` command is not the way to draw it.

The mod draws one row of figures, then one row for each thing the `buddy` plugin knows of the session. A row buddy has nothing for is left out, and so is any row past what the engine allows:

```
 sonnet │ ⎇ master ✱1 ↑1 │ ctx ▰▰▱▱▱ 34% │ 5h ▰▱▱▱▱ 12% ↻2h10 │ 7d ▰▰▱▱▱ 25% │ codemode │ $0.42
 buddies: yeti
 cs: reconnaissance [recon]
 skills: plugin-authoring
```

| Part | Source |
|---|---|
| Model badge, first on the row | `$.session.model()`, as `/model` shows it. Never dropped on a narrow row. |
| Branch (`detached` on a detached HEAD), `✱` changed paths, `↑` ahead, `↓` behind | `git status -b --porcelain` in the session folder |
| `⌂ <folder>` at the end of the `cs:` row, beside the recon badge, only in a linked worktree (a row of its own when buddy has nothing else) | `git rev-parse --git-dir --git-common-dir --show-toplevel`: the two dirs differ in a linked worktree, and the folder is the top level's name |
| `ctx`, `5h`, `7d` (five cells each), cost last | `$.session.usage()`: the figures of the engine's status line. A figure the engine does not have is left out. |
| Profile badge | The folder name of the profile (`.claude` is `claude`, `.claude-codemode` is `codemode`), read from the path of the session transcript |
| `buddies:`, `cs:` (the recon badge ends it), `skills:` | buddy's own code (`scripts/statusline.py` helpers), given the session id and folder |

Gauges are green below 60%, yellow from 60% and red from 85%. On a narrow row `7d` goes first, then the `5h` reset, the profile, `ctx` and the branch.

The figures are read once per turn (`session.start`, `turn.complete`), never while drawing.

## Needs

- A Claude Code build with hooks modules (`hooks/hooks.json` with `modules`). Measured on 2.1.332.
- The `buddy` plugin from the same marketplace, installed in the same profile. Its hooks write the state that `buddies:`, `cs:`, `skills:` and the recon badge read. Without it only the first row is drawn.
- `python3`, `git` on the path.

The mod finds buddy in `<profile>/plugins/cache/sdd-misc-plugins/buddy/<newest version>/`. It reads the profile folder from the path of the session transcript.

## Install

```
/plugin install code-status@sdd-misc-plugins
```

## Try it

```bash
claude --plugin-dir code-status
```

Check the mod with `claude plugin validate code-status` and `claude plugin test code-status`.

## Known limits

- Gauge colors are fixed 256-color codes, not theme colors: the engine lets only `StatusLine`'s `text` hold escape sequences. Light mode is not checked.
- It replaces the text of the engine's status line, so it does nothing where managed settings name a `statusLine` command (`isManaged`).
