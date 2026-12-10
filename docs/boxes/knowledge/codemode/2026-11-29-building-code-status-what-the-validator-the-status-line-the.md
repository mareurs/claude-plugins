---
kind: entry
status: open
title: 'Building code-status: what the validator, the status line, the install commands and the guards each refused'
created: 2026-11-29
entry_kind: lesson
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
source: knowledge-log/claude-mod-session-log entries of 2026-11-29; code-status commits 4e66fa19..cdc9f46f
status_since: 2026-11-29
topics:
- mods
- code-status
- authoring
---

**What:** Five refusals met while building `code-status`; each has an entry in `knowledge-log/claude-mod-session-log` with the call that failed.
- `claude plugin validate` refuses `on()` with a non-literal event name: write each registration with a literal.
- A `StatusLine` tree refuses a `Text` that holds an escape sequence. Only `e.props.text` may carry SGR colors; draw rows as one string there, within `e.props.maxRows`.
- `claude plugin install <p>@<marketplace>` writes the install record of the profile of the running session only: a profile that is not running gets nothing, and the release roster (`.env`) must list it or `release.sh` seeds no cache for it (`~/.claude-codemode` was missing until 2026-11-29).
- A session that enters a git worktree mid-session splits buddy's state, which lives under the project directory (`.buddy/<session>/`).
- Writing a file under `dev-mods/` from a codescout session: native `Write` is denied by the companion hook, and `create_file` outside the project root needs one `@ack` per new folder.

**Checked by:** each one failed once in this work stream and the fix was run; the scratchpad entries hold the calls and the commits. Tests: `code-status/tests` (15), `claude plugin validate`.

**Why it matters:** the next mod would meet the same five. Promote to a skill of the plugin that ships mods, or to `code-status/README.md`, when a second mod needs them.
