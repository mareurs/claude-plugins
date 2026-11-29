---
kind: entry
status: open
title: Where the cc-plugin-sec-default layer is seated, a user-tier mod is answered deny for classic.* and prompt.attachment; tool.call, ui.render, session.start and turn.complete work
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
source: probes run in session claude-plugins-d2 on 2026-11-29; bug 2026-11-28-hint-echo-and-session-toast-do-nothing-in-a-team
status_since: 2026-11-29
topics:
- sec-default
- tiers
- mods
---

**What:** In the profile `~/.claude-codemode` (account of organization "Stefanini - EMEA", a team organization) the built-in plugin `cc-plugin-sec-default` answers a `user`-tier mod `{ deny }` for `classic.*` hooks and for `prompt.attachment`. `tool.call`, `ui.render`, `session.start` and `turn.complete` of the same mod run. So `hint-echo` and `session-toast`, which hook `classic.*`, do nothing there; a hook that returns `systemMessage` from a settings (command) hook still reaches the user.

**Checked by:** probes in this session on build 2.1.332. A mod that hooked each event and logged its calls received a deny for the first two and ran for the other four. The `prompt.attachment` probe is in the bug entry; the debug-log line `bypassed by … (tier …)` is the engine's own record of such a layer (`reference.md`, "The types are the reference"). `session-bridge` 0.5.0 uses the `systemMessage` route: a notice addressed to a session shows its title and body on screen, confirmed by the user on screen.

**Not known:** whether the deny follows the organization's policy or Code Mode. `~/.claude-stef` is the same account (same account hash) and runs without the variable; the same probe there would tell. Until then do not call it a property of Code Mode.

**Why it matters:** it decides which of our mods can work for a user in a team organization: guards on `tool.call` and drawings yes; anything on `classic.*` no.
