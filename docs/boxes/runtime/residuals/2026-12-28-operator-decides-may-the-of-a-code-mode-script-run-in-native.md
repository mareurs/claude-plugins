---
kind: entry
status: done
title: 'Operator decides: may the $ of a Code Mode script run in native Bash instead of through the companion'
closed: 2026-12-28
created: 2026-12-28
entry_kind: residual
log:
- '2026-12-28 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 open -> done codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
status_since: 2026-12-28
---

**Question:** two problems stay in `quality/codemode-issues` (2026-12-01-timeout-3000-aborts-the-command-at-3000-ms-instead-of-moving, 2026-12-01-a-grep-class-exit-1-rg-no-match-shows-as-a-refused-bash-call). Both come from `runForScript`, which imitates the native `$`.

**Options:**
1. **Native Bash for a script's `$` (recommended).** Both problems go, and `runForScript` can be deleted. Cost: with no timeout a command moves to the background after 120 s, where the companion waits up to ten minutes; the guards beneath must let a script's Bash through.
2. Keep the companion's shell and repair the two cases in it. `$.process.run` has no background, so the first case needs a job runner of its own.
3. Leave it: a script gives a longer timeout, and reads exit 1 of `rg` as "no match".

`file()`, `write()` and `edit()` stay with codescout in every option.

**Evidence (2026-12-28, build 2.1.358, one run each, same prompt):** without the redirect a 3 s timeout moved the command to the background and it finished; `rg` with no match gave the note "No matches found". With it the command was stopped, and `rg` was listed as refused.

**What limits the choice:** the decision [[knowledge/codemode/2026-11-29-every-repl-read-write-and-edit-is-answered-by-the-companion]] wants a script's calls in codescout's log. It names Read, Write and Edit, not Bash; `runForScript` itself starts `bash` directly and codescout does not log it.

**A yes to 1 starts:** an Opus subagent writes the change as an ADR against that decision, the operator sees it, then the change with tests and one live run (about 0.2 USD).

## Proposal (2026-12-28): native Bash

Written by an Opus subagent from the code; its quotes and lines were checked, and what it could not read was measured (build 2.1.358, Sonnet, headless, no codescout and no user plugins unless named, one run per row, 0.26 USD in all). `R` = `codescout-companion/hooks/register.ts` at 3555ddd5.

**Decision.** A script's Bash goes to Claude Code's own tool with its input unchanged. A subagent that activated its own project stays on `run_command`.

1. In the Bash hook, `runForScript` and its call (R:141-170, R:803-807) are replaced by `if (!root && script) return next(e)`.
2. Beneath it (R:961) a script's Bash runs the worktree and door guards only, not the "use run_command" deny. Today a script's call skips both guards, because `runForScript` answers without `next`.
3. `pageBuffer` stays, for the subagent with its own project. `shellOut` stays, for `Read`.

**The recorded decision does not forbid it.** `2026-11-29-every-repl-read-write-and-edit-is-answered-by-the-companion` covers "every native Read, Write and Edit" and lists Bash under "Not done". The spec `2026-11-24-codescout-redirect-mod-design.md` does conflict ("Every command except a background one, for the model and for a script"): amend its three Bash paragraphs.

**Measured**

| Question | Result |
|---|---|
| Long output, exit 0 (108,894 bytes) | whole, in `.stdout` and in `.text()` |
| Long output, exit 3 (108,894 bytes) | 10,028 characters: the end is lost. Marked: `truncated: true`, and a note that says to send the output to a file |
| Permissions, auto mode | pipe, redirect, `python3 -c`, loop: all four ran |
| Permissions, default mode | the pipe ran; the other three need approval |
| Permissions, acceptEdits | pipe and redirect ran; `python3 -c` and the loop need approval |
| `cd sub`, then `pwd` in a new `$` | the first folder: `cd` does not persist |
| Commit hooks today (companion and codescout on) | they run: a failing pre-commit hook stopped the commit |

**Gains:** both open entries close; `run_in_background` works for a script; the permission rules and both guards apply to a script's shell; about 35 lines and three tests go.

**Losses**
- A command that fails with a long output loses its middle past 10,000 characters and its end past 30,000. Today it is whole to 4 MB. In 14,569 script calls (2026-11-29 to 2026-12-18, nearly all of them experiment runs) 593 failed. 118 of those texts were already cut, so their size is unknown; of the other 475, one was longer than 10,000 characters.
- With no timeout a command moves to the background after 120 s; today `$` waits up to ten minutes. The script must read `running`.
- Outside auto mode some commands ask for approval. Today a command that the rules refuse goes through `run_command` with no question.

**Still to measure, before a release:** the folder of a script in a worktree subagent. A wrong folder keeps those subagents on the present path. Windows is not tested.

**Against it:** a script that runs a long test suite wants the end of a failing output, and that is what native Bash drops. The note names the way out, and it costs one more run.

**Alternatives:** repair the companion's shell (the timeout needs a job runner of its own); native only with a timeout (repairs one of two, and `$` then has two behaviours); leave it.

**Revisit when:** Claude Code changes the id of a script's call, the contract of `$` or the 30,000 limit; or scripts are seen losing the end of a failing run.

**Confidence:** high on the code and the output sizes; medium on the choice, one run per row.

**A yes starts:** the change in a worktree, test first; the worktree-subagent measurement; one live run of the seven `$` and file checks; the gate; a local merge, no push.

## Built (2026-12-28), after the operator's yes

Commit 39c2f28c and the one after it. Seen live (build 2.1.358, Sonnet, headless, companion and codescout on, 0.83 USD in four runs):

- `$` with a 3 s timeout moved to the background and finished; `sleep 135` with no timeout moved there after 120 s and finished; `rg` with no match gave exit 1 with "No matches found"; no call was listed as refused. The session id, `file()`, `write()` and `edit()` work as before.
- The script of a subagent with `isolation: "worktree"` ran in its own worktree, and its bare `git commit` was refused with two worktrees present.
- In the main session `cd <the current folder> && git commit` is refused too: Claude Code drops that `cd` before a hook sees it. The refusal now says so; `git -C <path> commit` works.
- After an empty `rg "two words"` the model, not the script, gets the zero-hint text.

Not seen: Windows; a script that loses the end of a failing output in real work.

## Closed

The operator said yes on 2026-12-28; built, reviewed by an Opus subagent, seen live and merged. The section "Built" holds what was seen.

- **SHA:** 39c2f28c68c59b5b1d77dec0d5173dfe96b3fcb5 (main)
- **patch-id:** 28412e76012972d526887d1ae74211481a531781
