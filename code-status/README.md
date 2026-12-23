# code-status

A Claude Code mod that draws the status line in code mode, where a `statusLine` command is not the way to draw it.

The mod draws one row of figures, then one row for each thing the `buddy` plugin knows of the session, with the branch at the end of the `cs:` row. A row buddy has nothing for is left out, and so is any row past what the engine allows:

```
 ● Sonnet 5.5 │ ctx ▰▰▱▱▱ 34% 68k/200k │ 5h ▰▱▱▱▱ 12% ↻2h10 │ 7d ▰▰▱▱▱ 25% ↻3d4h │ 7dF 5% │ ⏱ 2h14 │ codemode │ $0.42
 buddies: yeti
 cs: reconnaissance [recon] ⎇ master ✱1 ↑1
 skills: plugin-authoring
```

| Part | Source |
|---|---|
| Model badge, first on the row | `$.session.model()`, as a name: `claude-sonnet-5-5` is `Sonnet 5.5`, `claude-3-5-sonnet-20241022` is `Sonnet 3.5`, a `[1m]` suffix is `(1M)`. A name it does not know is shown as it came. A confirmed effort level appears in parentheses. Never dropped on a narrow row. |
| Branch (`detached` on a detached HEAD), `✱` changed paths, `↑` ahead, `↓` behind, at the end of the `cs:` row beside the recon badge (a row of its own when buddy has nothing else) | `git status -b --porcelain` in the session folder |
| `ctx` (with the tokens used and the window, `68k/200k`), `5h` (with its reset), `7d` (with the days and hours left), five cells each | `$.session.usage()`: the figures of the engine's status line. A figure the engine does not have is left out. The `ctx` percent and window count against the auto-compact window, as `/context` does: see below. |
| `⏱ 2h14`, the time the session has run | `startedAt` of `$.session.usage()` |
| `●` before the model, while a turn runs | `isWorking` of the status line |
| Cost, last on the row | `cost` of `$.session.usage()`; `~` when a model has no known price |
| Code mode badge, before the profile badge, never dropped on a narrow row | `$.env.get('CLAUDE_CODE_EXPERIMENTAL_CODE_MODE')`, read once per turn: `1` draws `code mode`; any other value draws nothing |
| Profile badge | The folder name of the profile (`.claude` is `claude`, `.claude-codemode` is `codemode`), read from the path of the session transcript |
| `buddies:`, `cs:` (the recon badge ends it), `skills:` | buddy's own code (`scripts/statusline.py` helpers), given the session id and folder |

Gauges are green below 60%, yellow from 60% and red from 85%. On a narrow row `7d` goes first, then the time, the `5h` reset, the profile and `ctx`.

The figures are read once per turn (`session.start`, `turn.complete`), never while drawing. A `/compact` only clears `ctx`.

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

- The engine reports no rate-limit windows in some profiles (`rateLimits` is empty, measured on 2.1.347 with Max and Team accounts). The mod then reads the cache of the shell status line, `<profile>/statusline-usage-cache.json`: `session` is `5h`, `weekly_all` is `7d`, and each `weekly_scoped` window is `7d` and the first letter of its model (`7dF` for Fable). A window whose reset time has passed is dropped. A cache whose `fetched_at` is more than 15 minutes old is not shown; the `stale` flag of the file does not show the age. When the cache is missing or older than 10 minutes, the mod fetches `https://api.anthropic.com/api/oauth/usage` itself, once per refresh, and writes the cache in the same format. A small Python script reads the access token of `<profile>/.credentials.json`, so the token is never in an argument list. The script writes a backoff (`retry_after`) before the request, honours `Retry-After` on a 429, and skips an expired token until Claude Code renews it. A profile whose credentials file holds no access token (an API key, a proxy, a `CLAUDE_CODE_OAUTH_TOKEN` setup token) shows no `5h` or `7d`.
- The engine reports the model's window (`1M` on a 1M model), not the window that auto-compaction counts against. The mod reads that window itself: `CLAUDE_CODE_AUTO_COMPACT_WINDOW`, else `autoCompactWindow` in the project's `.claude/settings.local.json`, the project's `settings.json`, the profile's `settings.local.json`, the profile's `settings.json`. With none set (`auto`) it is 400k on a 1M model and the model's window on any other. A value that is not a token count of 100000 or more reads as `auto`, and the window never passes the model's. Managed settings are not read. A window set for one session only (the flag `--autocompact`, or `/autocompact` if it does not write a settings file) is not seen by the mod; `/context` shows the true window.
- After `/compact` the engine reports no tokens for the new window until the next response (its own status line has the same limit: `current_usage` is `null` or zero until the next API call). The mod hears the command `/compact` and takes `ctx` off the row; the end of the next turn brings it back with the new figure. A `/compact` that ends in an error leaves it. At an automatic compaction the mod gets no event of its own, and `ctx` is read again at the end of the turn, as always.
- The effort badge starts empty. It shows a concrete level when the main model starts a request or `/effort` reports a concrete level. A confirmed automatic selection clears the badge. A model change hides the previous model’s reading.
- Gauge colors are fixed 256-color codes, not theme colors: the engine lets only `StatusLine`'s `text` hold escape sequences. Light mode is not checked.
- It replaces the text of the engine's status line, so it does nothing where managed settings name a `statusLine` command (`isManaged`).
