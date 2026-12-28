---
kind: entry
status: fixed
title: 'Codex: with codescout only in Claude Code the guards refuse native tools for codescout tools that the session does not have'
claimed_by: a703132e-7c6c-4bb0-a792-a09ab1016d6e
closed: 2026-12-28
created: 2026-12-28
entry_kind: bug
log:
- '2026-12-28 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 open -> taken codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 edited:claimed_by codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 taken -> fixed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: low
status_since: 2026-12-28
---

**Seen (run 2026-12-27, entry [[2026-12-27-codex-detect-mjs-reads-no-config-toml-so-for-a-user-with]]):** with codescout in `.claude.json`, `pre-tool-guard.mjs` denies a native `apply_patch` of a Codex session. The detectors read the files of Claude Code in a Codex session too, after `config.toml`.

**Effect:** a user with codescout in Claude Code only gets, in Codex, refusals that name tools Codex does not have. The redirect circuit breaker limits it. Not seen at a real user.

**Fix, not started:** in a Codex session trust the configuration of Codex alone. First decide what a server of a Codex plugin or of a project `.codex/config.toml` is, because `config.toml` does not name it.

## Closed

Fixed in `f6558d23` and `f3d214d6` (2026-12-28), released locally in companion 1.30.7 and buddy 0.15.2.

**Decision:** in a Codex session only `$CODEX_HOME/config.toml` and an explicit `server_name` name codescout. Measured with codex-cli 0.180.0: it ignores `.mcp.json`, and it reads the `.codex/config.toml` of a trusted project only. That file and the servers of a Codex plugin are left out: the hooks run the binary that a config names, so a foreign repository could name any program, and a guard that stays silent does less harm than one that names missing tools.
**Revisit when** a user has codescout in Codex by a plugin or a project file only and `server_name` is not enough.

Checked in the real Codex with codescout in `.claude.json` only: 1.30.6 refuses the patch, the fix lets it run.
