---
kind: entry
status: accepted
title: A hook that only steers lets the call run and attaches the note; it refuses only a call that must not run
confidence: medium
created: 2026-12-25
entry_kind: decision
log:
- '2026-12-25 accepted created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
source: operator, 2026-12-25; probe of 2026-11-24
status_since: 2026-12-25
---

**Decision:** When a hook only wants to steer the agent, it lets the call run (or answers it) and puts the note after the result. It refuses only a call that must not run.

**Scope:** The hooks of `codescout-companion`. Not the guards that name a different fix (worktree, constitution and read-only guards) and not the escape of a guard whose codescout tool does not answer: that guard still stands down after three strikes.

**Context:** 2026-12-25. The probe in [[2026-11-24-a-hook-that-steers-an-agent-lets-the-call-run-and-attaches]] measured refuse-and-repeat against run-and-note on three tasks (Haiku, n=3): run-and-note cost fewer output tokens in every cell (512 against 1241, 1454 against 1814, 1560 against 3715). The redirect of the mod works this way today: it answers the native call from codescout and adds one line of `context`. `scribe-nudge.mjs`, the hook that asked for the same call twice, is not registered (9fb5547f).

**Alternatives considered:**
- Refuse once and let a repeat pass. Lost: the agent writes the whole call twice.
- Hold the call under a handle that the agent acknowledges. Lost: the agent used it in 1 of 9 runs.

**Consequences:** Now easier: no second write and no handle to explain. Now harder: the first call has already run, so the note can only advise about the next one.

**Change scenarios absorbed:** a new advisory hook; a new native tool to redirect.

**Rests on:** `CLAUDE.md` § IRON LAW, rules 5 and 6.

**Unanchored:** the rule spans the tool handlers of `codescout-companion/hooks/register.ts`; no single symbol carries it.

**Revisit-when:** a probe on Sonnet or Opus with a task the agent plans itself shows the opposite, or a new hook needs a refuse-and-repeat.
