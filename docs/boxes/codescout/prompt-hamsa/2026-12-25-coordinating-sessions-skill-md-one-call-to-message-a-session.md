---
kind: entry
status: open
title: 'coordinating-sessions SKILL.md: one call to message a session replaces the choice of transport'
created: 2026-12-25
entry_kind: audit
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
status_since: 2026-12-25
---

**Symptom:** none observed as a failure; the text asked an agent to choose between `SendMessage(to="uds:…")` and `post_notice(to=)` by the receiver's state, a choice that the mod and the bridge now make.
**Prompt under audit:** `session-bridge/skills/coordinating-sessions/SKILL.md`, § Messaging one session
**Read-as-stranger gap:** two rules for one job, and an address to copy by hand.
**Recommended next move:** one call, whatever the state; read the result (`Sent to` or `queued`). Done; 8,982 to about 8,080 bytes.
**Eval status:** case-03 of `eval/fixtures/session-bridge-coordinating` rewritten for the new rule; not run (absent, unverified, N=0)
**Prediction:** agents make no `SendMessage(to="uds:…")` call of their own for a first message, and make the same bridge call for an idle and a busy session.
**Confidence:** medium (the transport is tested live; the reading of the text is not)
**Outcome:** unobserved
