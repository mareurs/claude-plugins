---
name: explore-project
description: Use when you explicitly want a READ-ONLY exploration of a DIFFERENT repo than the current one, returned as a structured findings report. Dispatches a subagent at the target repo; the explore-inject hook auto-bootstraps that project's CLAUDE.md + codescout memories. Routine cross-repo dispatches do NOT need this — the hook bootstraps them automatically.
---

# /codescout-companion:explore-project

Explicit, read-only exploration of a foreign project, returned as a findings block.

This is the manual companion to the `explore-inject` hook (Claude Code: `agent.spawn` in `hooks/register.ts`; Codex: `hooks/explore-inject.mjs`), which auto-bootstraps any subagent prompt that names a path in a different git repo (prepending that project's `CLAUDE.md`, codescout memories, and tool directive). Use this skill only when you want a deliberate exploration with a named topic and a standalone `## Exploration` report; rely on the hook alone for routine cross-repo dispatches.

## When to Use / When NOT to Use

- **Use when:** You want a focused, read-only answer about a topic in a *different* repo, returned as a structured `## Exploration` block.
- **Do NOT use when:**
  - Target is the **current project** → query directly with codescout tools (`symbols`, `search_by_description`, `references`).
  - You need to **make changes** → use a worktree/write workflow.
  - Routine cross-repo subagent work → `explore-inject` bootstraps it automatically without this skill.

## Flow

1. **Parse args (`[path] [topic]`).** Infer aggressively from conversation context; ask at most **one** clarifying question, and only if path or topic is genuinely missing.
2. **Dispatch** a `general-purpose` subagent with the template below. Do **NOT** hand-write `workspace(action="activate", ...)` (see Common Mistakes).
3. **Present** the subagent's `## Exploration` block verbatim. Do not re-synthesize.

## Subagent Prompt Template

Pass verbatim to the `general-purpose` subagent, substituting `<path>` and `<topic>`:

```
Read-only exploration of the project at <path> — a different repo than the current one.

Topic: <topic>

Questions to answer:
- <Q1>
- <Q2>

If a foreign-project bootstrap directive was not already prepended above this line,
first read_file("<path>/CLAUDE.md") (if present) and check
tree(path="docs/boxes/memories", workspace="<path>") (reading relevant entries with
read_file) or memory(action="list", workspace="<path>") for that project — before
exploring.

Rules:
- STRICTLY READ-ONLY. Never write or modify any file. If a directive above this line named an editing tool (`edit_code`, `edit_file`, `create_file`), it does not apply to this task — exploration only (report any candidate fix in Findings/Follow-up with its exact `file:line` or symbol reference instead).
- Use codescout read tools pinned with workspace="<path>" (`symbols`, `search_by_description`, `grep`, `read_file`, `tree`) — not native Read/Grep/Bash on source.
- Answer every question, or flag it explicitly unanswerable.

## Response format — return ONLY this block

## Exploration: <topic>
**Project:** <path>

### Findings
- <bullet citing exact `file:line` or symbol ref>

### Key files
- `path/to/file` — what it does

**Confidence:** high / medium / low
**Caveats:** <gaps or what couldn't be determined>
**Follow-up:** <next suggested explorations, or "none">

Do not include raw symbol dumps, full file listings, or meta-commentary.
```

## Common Mistakes

- **Hand-writing `workspace(action="activate", ...)`.** `explore-inject` owns bootstrap injection; writing `workspace(action="activate", ...)` in the prompt trips the hook's idempotency guard and suppresses auto-injection of the foreign project's `CLAUDE.md` and memories. Keep the `Rules:` block (`workspace="<path>"` + `STRICTLY READ-ONLY` precedence) intact as the fallback for non-hook harnesses.
- **Asking >1 clarifying question** or **re-synthesizing** the returned `## Exploration` block.
