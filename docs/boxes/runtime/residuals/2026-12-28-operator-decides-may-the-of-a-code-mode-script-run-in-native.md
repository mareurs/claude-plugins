---
kind: entry
status: open
title: 'Operator decides: may the $ of a Code Mode script run in native Bash instead of through the companion'
created: 2026-12-28
entry_kind: residual
log:
- '2026-12-28 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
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
