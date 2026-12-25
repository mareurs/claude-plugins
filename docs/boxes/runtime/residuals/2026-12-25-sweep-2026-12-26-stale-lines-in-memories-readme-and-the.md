---
kind: entry
status: open
title: 'Sweep 2026-12-26: stale lines in memories, README and the catalogs, found and not fixed'
created: 2026-12-25
entry_kind: residual
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-25
---

**Left:** stale text that the sweep of 2026-12-26 found and checked, and did not fix. Fixed the same day: six facts of CLAUDE.md (75e17475), the search tips of `.codescout/system-prompt.md` (e54b28fe), the OpenCode routing rule (6670b914).

Memories (`.codescout/memories/`):
- `architecture.md:49` and `conventions.md:10`: "No CI". `.github/workflows/cross-platform-hooks.yml` and `auto-bump.yml` exist. `architecture.md:17` names `pre-tool-guard.sh` (it is `.mjs`); `:29` says SubagentStart injects the system prompt "verbatim" (it sends a pointer of about 3.4 KB). `conventions.md:25`: "lenient bash" (the companion's hooks are Node); `:29-30`: `memory(project="root", …)` (the parameter is `project_id`, and it returns the same file).
- `agent-dispatch-hooks.md:174`: SessionStart "still also injects a system-prompt pointer" (`session-start.mjs` holds no such string); `:175-177`: `onboarding(action="refresh_prompt")` (no such tool; `codescout onboard` has no refresh).
- `plugin-versioning-updates.md:22`: skills "came from the cache copy" (memory `plugin-load-channels` measured the working tree on 2026-12-23); `:28` "Decision pending" on CI bumps and `autoUpdate` (both exist now).
- `gotchas.md:17` and `reconnaissance.md:14`: buddy hook shell scripts under `set -e`, `post-tool-use.sh` (`buddy/hooks` holds `hook_dispatch.py`, `hooks.json`, `judge.env`, `run.mjs`). `gotchas.md:11` cites a plan at `docs/plans/…`; it is under `codescout-companion/docs/plans/`.
- `sdd-no-multi-agent.md:6, 9`: six commands (three exist: approve, review, sdd-init) and `subagent-inject.sh` (`.mjs`). Nothing points to this topic. Its first line names a path of an outside organisation: the operator decides whether that may stay public.
- `project-overview.md`, `language-patterns.md`, `onboarding.md` (34 bytes, empty): last changed 2026-08-18; nothing points to the first two.
- `research/`: five Codex 0.169/0.170 topics (13,486 B) describe an install that is gone (`codex --version` is 0.179.0); no tracked file points to them.

README and catalogs:
- `README.md:210` (`post-tool-guidance`, no such hook), `:214` (`ce-activate-project`; the file is `cs-activate-project.mjs`), `:94` (jq), `:267` (two guards; there are three and a pre-commit). The hook list of that section describes an older set of hooks.
- `.claude-plugin/marketplace.json:25`: "GitHub context" and "drift warnings" (neither is in the hooks); `:47`: "9 specialist masters" (12). `codescout-companion/.claude-plugin/plugin.json:3`: "Injects the project system-prompt into subagents … surfaces drift warnings".
- `harnesses/README.md:15` and `harnesses/agy/README.md`: "10 skills" (11). `harnesses/opencode/README.md:508` still shows `read_markdown`.

**Waits for the operator** (a rule, not a stale line): `where-agents-listen.md:3` and `:27` say hook text "is read and not acted on" and that a hook suits "a fact or a refusal"; the same file holds four measurements where an instruction in a hook moved 5 of 5, 6 of 6 and 11 of 12 sessions. CLAUDE.md:55 repeats the old half. Also CLAUDE.md § "A skill that makes a box also migrates its old tracker" (1,622 B, every session) applies only to a session that writes such a skill, and CLAUDE.md names no push branch although memory `development-commands` says pushes go to `experiments-micurs`.

**From:** the sweep of 2026-12-26 (scratch plan of session dccb64c1; five read-only helpers).

**Next:** fix the memories with `memory(action="edit")`, one topic a commit; then the README hook list as one rewrite from `hooks/hooks.json`.
