---
kind: entry
status: wontfix
title: 'hint-echo and session-toast do nothing in a team organization: cc-plugin-sec-default bypasses classic.* hooks of a user-tier mod'
closed: 2026-12-08
created: 2026-11-28
entry_kind: bug
log:
- '2026-11-28 open created codescout:9cdd7e7e-6106-4e24-ae0b-afe592be19bb'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
- '2026-12-08 open -> wontfix codescout:anonymous'
severity: medium
status_since: 2026-12-08
---

**Observed (2026-11-28, Claude Code 2.1.332, a profile whose organization is team):** the debug log says `cc-plugin-sec-default@builtin seated outermost: the organization is team`, then `hint-echo: classic.PreToolUse bypassed by cc-plugin-sec-default (tier user); beneath runs`, and the same for `session-toast` on `classic.UserPromptSubmit` and `classic.PostToolUse`. The session also shows a notice for each skip. Both mods hook only `classic.*` events, so in such an organization they do nothing.

**Probe:** a `--plugin-dir` mod that hooked every event class reached `session.start`, `turn.start`, `turn.complete`, `prompt.submit` and `tool.call`; `classic.SessionStart`, `classic.Stop`, `classic.PreToolUse`, `classic.PostToolUse`, `classic.UserPromptSubmit` and `prompt.compose` were bypassed. On 2026-11-29, in the codemode profile, `prompt.attachment` (the native event for a settings hook's context, `origin.kind: hook`) was bypassed too: a probe mod got the notice `its prompt.attachment hook was skipped` and its log stayed empty. So reading what a hook hands the model is closed to a `user`-tier mod there, native event or not; the types say sec-default answers a `user`-tier caller `{ deny }`. In another profile (not team), hint-echo's `classic.PreToolUse` ran (earlier probe logs of the same day). On 2026-11-30, in the codemode profile, `session-toast` reported `classic.UserPromptSubmit` and `classic.PostToolUse` skipped on every prompt and tool call of a session that sent three notices to a peer, so no toast appeared from either route.

**Fix direction:** move what can move to `tool.call` (it carries `deny`, a rewritten input and `context`), or say in each README that the mod does not run under a team organization's default policy.

**2026-12-08 check:** session-toast is fixed: it reads notices on tool.call and prompt.submit too (commit ec0ac39f, session-toast/README.md line 34). hint-echo still hooks only classic.PreToolUse, classic.PostToolUse and classic.PostToolUseFailure (hint-echo/README.md line 7), so it still does nothing in a team organization. Open for hint-echo only.

## Closed

Session-toast already supports the notice routes described in its README. Hint-echo remains a reader of classic tool-hook context, which the measured Team policy skips. Commit 050eacda documents this compatibility limit in hint-echo/README.md. The local module validates and its five tests pass.
