# code-status

A Claude Code mod that draws the status line in code mode, where a `statusLine` command is not the way to draw it.

The mod runs the status line of the `buddy` plugin (`scripts/statusline.py`): the pet, its mood, the loaded specialists, and the `cs:` and `skills:` lines. It puts gauges on the first row of the pet, where buddy leaves the right side empty:

```
  ≈|≈|≈   ⎇ master ✱1 ↑1 │ ctx ▰▰▰▱▱▱▱▱ 34% │ 5h ▰▱▱▱▱▱▱▱ 12% ↻2h10 │ 7d ▰▰▱▱▱▱▱▱ 25% │ $0.42
  /\_/\  Fox · flow
 (°‿°)>  skills: plugin-authoring
  / \ /  [recon]
 ~~ ~~
```

| Part | Source |
|---|---|
| Model badge, first on the row | `$.session.model()`, as `/model` shows it. Never dropped on a narrow row. |
| Profile badge, last on the row | The folder name of the profile (`.claude` is `claude`, `.claude-codemode` is `codemode`), read from the path of the session transcript |
| Branch, `✱` changed paths, `↑` ahead, `↓` behind | `git status -b --porcelain` in the session folder |
| `ctx`, `5h`, `7d`, cost | `$.session.usage()`: the figures of the engine's status line. A figure the engine does not have is left out. |
| Pet, `cs:`, `skills:`, specialists | `buddy/scripts/statusline.py`, given the session JSON |

Gauges are green below 60%, yellow from 60% and red from 85%. On a narrow row the cost goes first, then `7d`, the `5h` reset, `ctx` and the branch. The engine cuts the line at 5 rows: a row past that (buddy's `skills:`) moves to the right of the first art row that has room.

The figures are read once per turn (`session.start`, `turn.complete`), never while drawing.

## Needs

- A Claude Code build with hooks modules (`hooks/hooks.json` with `modules`). Measured on 2.1.332.
- The `buddy` plugin from the same marketplace, installed in the same profile. Its hooks write the state that the pet, `cs:` and the specialists read. Without it the line shows the gauges only.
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
