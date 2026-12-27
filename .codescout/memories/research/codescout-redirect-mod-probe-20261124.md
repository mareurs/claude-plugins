# Answer a native tool call from codescout: probe (measured 2026-11-24, 2.1.331)

The probe became the redirect in `codescout-companion/hooks/register.ts`. Results for each tool: `docs/superpowers/specs/2026-11-24-codescout-redirect-mod-design.md` § Results.

- A `tool.call` hook answers with `{ result, context? }` in place of `next(e)`. `.catch` must pass the call on to `next(e)`.
- Claude Code's mod types had no result schema for `Grep` and `Glob`. That it accepted a result there proves little; look at it again after a Claude Code update.
- A tool that `permissions.deny` in the settings names never reaches the model, so no hook can answer it.
- The shapes of a `read_file` reply (header, notes, footer) are listed at the top of `codescout-companion/hooks/core/read-reply.mjs`. Strip them, or line numbers move by 2.
- A codescout write outside the project root answers `pending_ack` and writes nothing: detect it.
- codescout accepts the native argument names (`src/tools/core/param_alias.rs`): do not rename arguments in the mod.
