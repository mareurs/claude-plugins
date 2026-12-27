---
kind: entry
status: fixed
title: 'explore-inject never runs in Codex: its matcher is Agent and the tool is named collaborationspawn_agent'
claimed_by: dccb64c1
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> taken codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 edited:claimed_by codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 taken -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-27
---

**Symptom:** `codescout-companion/hooks/codex-hooks.json` registers `explore-inject.mjs` on PreToolUse with the matcher `Agent`. In Codex 0.180.0 the tool of a spawn is `collaborationspawn_agent`, and a hook with the matcher `Agent` did not run for it.
**Reproduction:** `codex exec` with a scripted model on 127.0.0.1 and one hook per matcher (2026-12-27, session dccb64c1). `Edit`, `Write`, `Bash`, `apply_patch`, `mcp__codescout__.*` and `collaborationspawn_agent` ran; `Agent`, `Task`, `spawn_agent`, `Read`, `Grep`, `Glob` and `EnterWorktree` did not.
**Effect:** a Codex helper gets no project bootstrap in its brief. SubagentStart still runs.
**Next:** design `docs/superpowers/specs/2026-12-27-codex-recordings-and-ways-out-design.md`, part 1; `updatedInput` needs `permissionDecision: "allow"` in Codex, and the input field is `message`, not `prompt`.

## Closed

Fixed in 6bce9eec: the group matches `Agent|collaborationspawn_agent`, and the hook reads and writes `message` for both spawn names of Codex. `tests/test_codex_payloads.py` fails on a matcher that matches no tool of Codex (red with the old matcher). Limit: with gpt-6.3-astra the schema marks `message` as encrypted, so with OpenAI's service the hook probably finds no path and adds nothing; not run with a real model. SubagentStart still informs the helper. Reaches Codex with the next release, and Codex then asks for trust again.
