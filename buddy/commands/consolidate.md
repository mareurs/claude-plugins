---
name: buddy:consolidate
description: Consolidate accumulated memories — merge near-duplicates, archive stale entries, summarize tag-clusters, surface contradictions for resolution. Runs as a four-phase pipeline (rules shortlist → specialist judgment → user dry-run gate → apply). Pass a target (specialist alias, `common`, `all`) or one of the sub-commands `apply`/`revise <text>`/`cancel`. With no argument, consolidates memories of currently active specialists.
---

You are running memory consolidation. The argument passed by the user is `$ARGUMENTS`.

<!--
Specialists this command can target (alias-table parity with summon.md):
- `debugging-yeti`
- `testing-snow-leopard`
- `refactoring-yak`
- `ml-training-takin`
- `performance-lammergeier`
- `planning-crane`
- `architecture-snow-lion`
- `docs-lotus-frog`
- `data-leakage-snow-pheasant`
- `security-ibex`
- `prompt-hamsa`
- `codescout-pika`
-->

## Step 1 — Parse the argument

Trim the argument:

- **Empty:** target = each currently-active specialist (`active_specialists` in session state) plus their `common/` overlap. If `active_specialists` is empty, print `→ no active specialists. Use /buddy:summon first, then /buddy:consolidate.` and stop.
- **`apply`, `revise <text>`, or `cancel`:** jump directly to Step 6.
- **`common`:** operate on the `common/` bucket, judged by each active specialist in turn.
- **`all`:** targets every specialist directory under both channel roots. Require explicit confirmation first: print `→ this will consolidate every specialist's memories — type /buddy:consolidate all confirm to proceed.` and stop. Only the literal argument `all confirm` proceeds to Step 2.
- **Otherwise:** resolve to a specialist directory via `summon.md`'s alias table (if ambiguous or unresolved, print the table and stop).

## Step 2 — Resolve channel roots

- **Global channel:** `${BUDDY_HOME:-~/.buddy}/memory/` (via `scripts.buddy_paths.global_memory()`).
- **Project channel:** `<project_root>/.buddy/memory/` if it exists.

Run Steps 3–5 for each `(channel-root, specialist)` pair.

## Step 3 — Phase 1: build the deterministic candidate brief

```bash
python3 -c "
import sys
sys.path.insert(0, '${CLAUDE_PLUGIN_ROOT}')
from pathlib import Path
from scripts.consolidate import find_candidates, render_brief
cand = find_candidates(Path('<channel-root>'), '<specialist>')
print(render_brief(cand))
"
```

If every candidate category is empty (no slug groups, tag clusters, stale entries, contradictions, or orphans), print `→ <specialist> in <channel>: nothing to consolidate.` and skip to the next pair without invoking the specialist.

## Step 4 — Phase 2: emit brief + full entries + protocol, await YAML plan

Ensure the target specialist is currently summoned (ask user consent before running `/buddy:summon <specialist>` if not active; never auto-summon silently). Provide verbatim in the active turn:

1. The candidate brief from Step 3.
2. The **full raw body** (frontmatter + body) of every memory `.md` file referenced in the brief — read each file with `Read` (`.buddy/` and `~/.buddy/` are guard-exempt) or codescout `read_file` (`mcp__codescout__read_file` with `force=true` so raw markdown is returned intact rather than a heading outline).
3. The contents of `${CLAUDE_PLUGIN_ROOT}/data/consolidation-protocol.md`.

Prompt the specialist: *"Emit your consolidation plan as a fenced `yaml` code block matching `consolidation-protocol.md`'s required schema (`plan_version: 1`). Nothing outside the `yaml` fence is parsed."*

## Step 5 — Phase 3: validate and cache both `.consolidation-plan.md` and `.consolidation-plan.yaml`

Extract the first fenced `yaml` block from the specialist's response, validate it with `parse_plan`, and write **both** cache files in `<channel-root>`:
- `<channel-root>/.consolidation-plan.md` — human-readable dry-run review rendered by `render_plan_for_user(plan)`.
- `<channel-root>/.consolidation-plan.yaml` — the raw validated YAML string that `apply_plan_from_cache()` re-parses when `/buddy:consolidate apply` runs.

```bash
python3 -c "
import sys
sys.path.insert(0, '${CLAUDE_PLUGIN_ROOT}')
from pathlib import Path
from scripts.consolidate import parse_plan, render_plan_for_user
root = Path('<channel-root>')
raw_yaml = Path('<temp-plan-file>').read_text(encoding='utf-8')
plan = parse_plan(raw_yaml)
(root / '.consolidation-plan.yaml').write_text(raw_yaml, encoding='utf-8')
(root / '.consolidation-plan.md').write_text(render_plan_for_user(plan), encoding='utf-8')
"
```

- If `parse_plan` raises `ValueError`, report `→ specialist plan was unparseable. Raw response saved at <temp-plan-file>. Run /buddy:consolidate revise <feedback> to retry.` and stop.
- Otherwise show the rendered `.consolidation-plan.md` summary and announce: `→ dry-run plan cached at <channel-root>/.consolidation-plan.md (.yaml staged for apply). Run /buddy:consolidate apply | revise <text> | cancel`.

## Step 6 — Sub-command routing (`apply` | `revise <text>` | `cancel`)

- **`apply`:** execute cached `.consolidation-plan.yaml` plans across both channel roots:
  ```bash
  python3 -c "
  import sys
  sys.path.insert(0, '${CLAUDE_PLUGIN_ROOT}')
  from scripts.consolidate import apply_plan_from_cache
  print(apply_plan_from_cache())
  "
  ```
- **`revise <text>`:** re-run Steps 3–5 appending `## User feedback (consider before plan)` + `<text>` verbatim to the candidate brief.
- **`cancel`:** delete **both** `.consolidation-plan.md` **and** `.consolidation-plan.yaml` under both global (`${BUDDY_HOME:-~/.buddy}/memory/`) and project (`<project_root>/.buddy/memory/`) channel roots, then confirm cancellation. Deleting both files ensures a subsequent `/buddy:consolidate apply` cannot execute a cancelled plan.
