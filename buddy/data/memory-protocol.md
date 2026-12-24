# Memory Protocol

Capture only hard-won lessons that would change a future decision:

1. **Judgment, not transcripts.** If a lesson would not alter future action, save nothing.
2. **POV-scoped voice.** Write in your own specialist voice, addressed to your future self.
3. **Empty is valid (two-strike default).** Routine single-instance work needs zero memory writes; never invent filler lessons at `/buddy:dismiss` or `/buddy:introspect`.

## When & where to save

- **Triggers:** Explicit user request (`/buddy:remember ...`), autonomous mid-turn discovery (announce *before* writing), or dismissal/introspection reflection.
- **Routing (`Ambiguous → project`):**
  - **`project`** (`<repo-root>/.buddy/memory/`) — references this repo's files, scripts, conventions, infra, data, or team choices, **or whenever scope is ambiguous** (project scope contains blast radius to this repo).
  - **`global`** (`${BUDDY_HOME:-~/.buddy}/memory/`) — purely repo-independent craft heuristics.
- **Path & slug:** `<channel>/<specialist>/<slug>.md` (e.g. `testing-snow-leopard`), or `<channel>/common/<slug>.md` only if truly universal across all 12 specialists. Slug is 3–6 kebab-case words; slug collision updates the existing entry.

## Dedup before writing (mandatory)

1. Read `<channel>/INDEX.md` and check your `<specialist>` (or `common`) section for **exact/near-identical slug tokens** OR **≥2 tag overlap** on the same underlying invariant.
2. **Match found:** Read the existing `.md` file, fold the new nuance into its body, bump `updated: YYYY-MM-DD`, and refresh its `INDEX.md` line — **do not create a second file**.
3. **No match:** Write a new `.md` file and add/sort its `<specialist>/<slug>` line in `<channel>/INDEX.md`.

## Announce, entry format, and staging

Always emit this exact one-line announcement **before** writing (undo on next-turn user objection via `git restore --staged <path> && rm <path>` for project, or `rm <path>` for global):

```
→ memory: <scope> / <specialist-or-common> / <slug> — <one-line hook>
```

```markdown
---
specialist: <directory>           # or "common"
scope: global | project
slug: <kebab-slug>
created: YYYY-MM-DD
updated: YYYY-MM-DD
tags: [tag1, tag2]
---

**Lesson:** <imperative rule>
**Why:** <failure mode or evidence>
**How to apply:** <concrete trigger in future work>
```

- **Project writes — stage only, NEVER commit:** Run `git add .buddy/memory/<rel-path> .buddy/memory/INDEX.md` and report `staged — commit when ready.` (If `.buddy/memory/` is unwritable or not a git repo, report `→ memory: skipped (project dir not writable)` and do not retry.)
- **Global writes:** Write directly under `${BUDDY_HOME:-~/.buddy}/memory/` (single shared home; no git staging or mirroring).
- **Consolidation:** When entries accumulate or contradict, `/buddy:consolidate` runs the `consolidation-protocol.md` YAML pipeline.
