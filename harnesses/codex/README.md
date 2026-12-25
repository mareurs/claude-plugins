# Codex

Codex loads this repository's plugins directly (`.agents/plugins/marketplace.json`). This directory holds the one part that is not a plugin: the status line.

## Status line

`statusline.py` draws the rows of the [`code-status`](../../code-status/) mod in the Codex footer:

```
 ● GPT-6.3-Astra (medium)  │ claude-plugins │ ctx ▰▰▱▱▱ 34% 68k/200k │ 7d ▱▱▱▱▱ 5% ↻1d4h │ ⏱ 2h14 │  codex
 buddies: yeti
 cs: reconnaissance [recon] ⎇ main ✱1 ↑1
 skills: brainstorming
```

| Part | Source |
|---|---|
| Model and effort, directory, `●` while a turn runs, cost when Codex has one | The snapshot Codex sends with each read |
| `ctx` | Tokens over window, as in the mod. Codex's own percentage leaves out a base amount, so it is lower |
| `5h`, `7d` | The account's windows, named by their length. A window the account does not have, or one past its reset, is left out. Another limit shows its name and percentage only |
| `⏱` | The age of the thread, from its id (UUIDv7) |
| Badge at the end | The Codex profile, else `codex` |
| `buddies:`, `cs:`, recon badge, `skills:` | The `buddy` plugin's state in `<folder>/.buddy/<thread id>/`, read with buddy's own code. `skills:` holds the skills the user selected |
| Branch, `✱` changed paths, `↑` ahead, `↓` behind | `git status`, read by the helper of `../agy/statusline.py` |

A narrow terminal wraps the row between segments: Codex does not tell a provider the width, so nothing is dropped.

### Install

```bash
codex mcp add code-status -- python3 -u "$PWD/harnesses/codex/statusline.py"   # from the root of this checkout
```

Then start a new Codex session, open `/statusline`, choose **Choose a status line provider** and select **code-status**. Codex saves the choice in `~/.codex/config.toml`:

```toml
[tui]
status_line_provider = { server = "code-status", tool = "statusline" }
```

To go back, select **Default status line** in the same place; `codex mcp remove code-status` removes the server.

Needs `python3`, `git` and Codex 0.179.0 or later (measured on 0.179.0). Codex starts the file as an MCP server, so an edit is seen after the server restarts. After a failed read Codex stops asking until you select the provider again. The tool is marked `visibility: ["app"]`: asked for it, the model answered that it has no such tool.

## Tests

```bash
bash harnesses/codex/tests/test-codex-statusline.sh
```

`tests/run-all.sh` runs it too.
