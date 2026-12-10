---
kind: entry
status: fixed
title: explore-inject rewrites an Agent prompt after auto mode reviewed it, so a foreign-repo dispatch is refused once and must be sent again
closed: 2026-12-07
created: 2026-12-07
entry_kind: bug
log:
- '2026-12-07 open created codescout:474b43ce-7478-43f2-8127-fb23aca94d2d'
- '2026-12-07 open -> landed codescout:474b43ce-7478-43f2-8127-fb23aca94d2d'
- '2026-12-07 landed -> fixed codescout:474b43ce-7478-43f2-8127-fb23aca94d2d'
status_since: 2026-12-07
---

**Summary:** in auto mode, the first `Agent` call whose prompt names a path in another repository is refused. The explore-inject step of codescout-companion changes the prompt after the classifier saw it.

**Symptom (2026-12-07):** "The server-side auto mode classifier gave no verdict for Agent: a hook changed this call's input after auto mode reviewed it". The refusal asks for the same call with the rewritten input. The second call launched.

**Reproduction:** claude-plugins session in auto mode; dispatch `Agent` with a prompt that works in a git repository under the session scratchpad. HEAD 6d8958e4.

**Root cause:** not verified. The injected block starts with `[[cs-explore-bootstrap]]`.

**Evidence:** the refusal text above, from the tool result.

**Cost:** one refused turn, and the whole prompt is written a second time.

**Resume:** read how the mod and `explore-inject.mjs` rewrite the prompt, and whether the bootstrap can arrive without changing the input.

## Now

**Root cause (verified):** the mod ran `agentHooks` on `tool.call` and passed `next({ ...e, ...updatedInput })`, after auto mode had reviewed the input (`hooks/register.ts`, the Agent group).
**Fix:** 21901368. The bootstrap is applied on `agent.spawn`; `agentHooks` proposes no rewrite in auto mode. Tests: agent-hooks.test.mjs (auto mode), companion-mod.test.ts (agent spawn).
**Open:** a live check. After `/reload-plugins`, one dispatch into another repository in auto mode must launch on the first call, and the subagent's prompt must start with `[[cs-explore-bootstrap]]`.

## Closed

Fixed in 21901368. Live check 2026-12-07 after /reload-plugins, auto mode, Claude Code 2.1.337: an Agent dispatch naming another repository launched on the first call, and the subagent quoted its prompt as starting with [[cs-explore-bootstrap]], one occurrence. One run, haiku.
