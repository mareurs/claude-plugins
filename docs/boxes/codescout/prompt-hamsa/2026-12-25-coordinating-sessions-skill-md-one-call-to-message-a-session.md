---
kind: entry
status: held
title: 'coordinating-sessions SKILL.md: one call to message a session replaces the choice of transport'
closed: 2026-12-25
created: 2026-12-25
entry_kind: audit
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
- '2026-12-25 open -> held codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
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

## Closed

**Eval status:** present: 9 cases (5 held out, written from the code by an author who did not read the skill), 4 models, arms without / old / with, n=5, 540 answers, judges agree on 98.3%. Baseline: `eval/baselines/2026-12-26/session-bridge/session-bridge-coordinating/SUMMARY.md`. Cost 14.58 USD.

**Outcome:** held. In case-05 (idle target, `uds=` in its row) the new text gave 20 of 20 bridge calls to the right session; the old text gave 0 of 20, by its own rule; without the skill, 6 of 20 named the right session in a `send_message` call and the judges accepted 1 in full. The shorter text lost nothing on cases 01, 02, 04, 06, 08 and 09 (1.00 on every model). It still answers a peer by the address that the message names (case-08, 20 of 20).

**Limits:** one turn, no tools, no tool schemas in context, so this measures the reading of the text and not live calls. Cases 06, 08 and 09 also pass without the skill, so they show no harm, not a gain. One answer of 20 in case-07 sent a queued point again (sonnet-5.6). Two of 20 answers in case-07 (hydrogen) left out the title of `post_notice`, which the schema requires and the judge does not score.
