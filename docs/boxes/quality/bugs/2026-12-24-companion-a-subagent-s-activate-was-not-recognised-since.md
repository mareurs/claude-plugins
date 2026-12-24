---
kind: entry
status: fixed
title: 'companion: a subagent''s activate was not recognised since codescout answers in text, and it moved the parent session''s codescout-active marker'
closed: 2026-12-24
created: 2026-12-24
entry_kind: bug
log:
- '2026-12-24 open created codescout:aec19e33-e2e1-4e25-8ae3-886f5f6c76cb'
- '2026-12-24 open -> fixed codescout:aec19e33-e2e1-4e25-8ae3-886f5f6c76cb'
severity: medium
status_since: 2026-12-24
---

**Symptom:** after a subagent's `workspace(action="activate")`, `readAgentRoot` returned null and the session's `codescout-active` marker named the subagent's project. The write guards and the statusline then judged by the wrong project.

**Cause:** `movedThisSubagent` (`codescout-companion/hooks/core/post-tool.mjs`) looked for `activated · … · moved: this subagent`. Since codescout d0eec53f9 (2026-12-08) the answer is a text: `activated <name> at <root> · moved: this subagent`. The tests used the old text, so they stayed green.

**Fix:** 3c423aee (patch-id d25645ef5df487807f9f67a2e33a596825b0b346) and 81eb3852 (patch-id a41fe079ac0a5918a53eb50cc224ec3242ef99b9): both forms are read, and the root comes from the text. Test: `the text answer records the root it names, and leaves the marker of the session alone`.

**Checked live 2026-12-24:** a subagent of a new session activated a project; no marker was written for the session.

## Closed

Fixed by 3c423aee and 81eb3852 on local main; the Fix and Checked live lines above hold the evidence.
