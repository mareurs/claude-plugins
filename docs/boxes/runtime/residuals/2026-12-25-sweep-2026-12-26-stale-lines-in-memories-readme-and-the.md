---
kind: entry
status: done
title: 'Sweep 2026-12-26: memories and CLAUDE.md lines that wait for a decision'
closed: 2026-12-27
created: 2026-12-25
entry_kind: residual
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-26 edited:title codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
- '2026-12-27 open -> done codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
---

**Left:** the stale lines of memories, README and catalogs are corrected in 5cd08e92. These parts need a decision of the operator:

- `sdd-no-multi-agent.md`: nothing points to this memory, it names six commands (three exist), and its first line names a path of an outside organisation in a public repository. Delete it, or keep it without the path?
- `project-overview.md`, `language-patterns.md`, `onboarding.md` (34 bytes, empty): last changed 2026-08-18; nothing points to the first two. Delete?
- `research/`: five Codex 0.169/0.170 topics (13,486 B) describe an install that is gone; no tracked file points to them. Delete?
- `where-agents-listen.md:3` and `:27` say hook text "is read and not acted on" and that a hook suits "a fact or a refusal"; the same file holds four measurements where an instruction in a hook moved 5 of 5, 6 of 6 and 11 of 12 sessions. CLAUDE.md:55 repeats the old half.
- CLAUDE.md § "A skill that makes a box also migrates its old tracker" (1,622 B, every session) applies only to a session that writes such a skill, and CLAUDE.md names no push branch although memory `development-commands` says pushes go to `experiments-micurs`.

**From:** the sweep of 2026-12-26 (session dccb64c1), continued by session d232d37f.

**Next:** ask the operator, then delete or edit in one commit.

## Closed

Checked at the files on 2026-12-27. `4377998b` dropped the memories that nothing uses and corrected where an agent listens; CLAUDE.md names the push branch and holds the skill-migration rule in two lines. `onboarding.md` stays: it is the marker that the project was onboarded. The Codex research topics stay: evidence documents and a ledger entry point to them.
