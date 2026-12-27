---
name: buddy:summon
description: Summon a specialist bodhisattva to help with a specific craft. Describe who you need in plain language — e.g. "debug", "testing", "ML training", "architecture", "security", "refactor", "performance", "docs", "data leakage classic", "data leakage llm", "planning", "prompt". Some specialists have lenses; pass them as `<specialist>:<lens>` (e.g. `data-leakage:llm`). An ambiguous argument prints the specialist table and exits without loading anything.
---

You are resolving a summon request. The argument passed by the user is `$ARGUMENTS`.

## Step 0 — Check for the hook-injected payload (fast path)

`scripts/summon_bootstrap.py` (`UserPromptSubmit` hook) resolves unambiguous summons before this command runs and spills large persona payloads (`SKILL.md` + lens + memories + `Memory Protocol` + `Gates`) to a guard-exempt file under `.buddy/<sid>/` so hook stdout never hits Claude Code's ~2 KB preview truncation. Check context for one of these markers first:

- `<!-- buddy:summon-payload specialist=<dir> … payload-file=<path> -->` — **read `<path>` once** to load `SKILL.md` + lens + memories + `Memory Protocol` + `Gates` verbatim:
  - In Claude Code, use `Read` on `<path>` (`.buddy/` is guard-exempt, and `Read` returns the full persona intact rather than a heading outline).
  - **Codex:** call `mcp__codescout__read_file(path="<path>", start_line=1, end_line=200, force=true)` and continue by line range until EOF (do not use a shell command to read it).
  - Then **skip Steps 1–2.6 and Steps 5–6** (discovery, logging, and `active_specialists` state updates already ran hook-side) and go straight to **Step 3** (announce) and **Step 4** (adopt voice).
- `<!-- buddy:summon-payload specialist=<dir> … -->` *(no `payload-file`)* — small payload already inlined in context. **Skip Steps 1–2.6 and Steps 5–6**; go straight to **Step 3** and **Step 4** without re-reading any file.
- `<!-- buddy:summon-already-active specialist=<dir> -->` — emit Step 2a's short refresh line and continue; load nothing.

**No marker present** (ambiguous/empty arg, missing required lens, or unreadable `payload-file`) → proceed with Step 1 fallback below.

## Step 1 — Identify the specialist (and lens) across three scopes

Parse `$ARGUMENTS` into `<specialist>` and optional `<lens>` (`:` or whitespace separated, e.g. `data-leakage:llm` or `data leakage llm`). Discover specialists across `builtin` < `global` (`${BUDDY_HOME:-~/.buddy}/skills/`) < `project` (`<project_root>/.buddy/skills/`), where higher-precedence scopes override lower ones on name collision:

```bash
bash "${CLAUDE_PLUGIN_ROOT}/scripts/discover-specialists.sh"
```

### Builtin specialist table (frozen — 12 entries)

| Directory | When to summon | Lens? |
|---|---|---|
| `debugging-yeti` | Bug resists surface fixes, flaky tests, failure doesn't match symptom | — |
| `testing-snow-leopard` | Designing test suites, coverage gaps, flaky tests, asserting correctness | — |
| `refactoring-yak` | Structural code transformation, cleaning up tangled code | — |
| `ml-training-takin` | Training loops, inference parity, ML pipeline issues | — |
| `performance-lammergeier` | Profiling, latency, throughput, optimization | — |
| `planning-crane` | Work planning, task sequencing, breaking down large efforts | — |
| `architecture-snow-lion` | System boundaries, module design, interface decisions | — |
| `docs-lotus-frog` | Technical writing, documentation architecture | — |
| `data-leakage-snow-pheasant` | ML data hygiene, evaluation integrity, train/test leakage | **required**: `classic` or `llm` |
| `security-ibex` | Security review, threat modeling, vulnerability analysis | — |
| `prompt-hamsa` | Improving a prompt — critique, drafting from scratch, diagnosing model misbehavior, or coaching toward eval-driven iteration | — |
| `codescout-pika` | Auditing codescout tool-call usage — inefficient tool patterns, recurring frictions, hookify candidates | — |

- **Matching:** Fuzzy-match intent over composed index keys ("debug" / "yeti" → `debugging-yeti`). If empty or genuinely tied across multiple specialists, print the composed index grouped by scope and stop without loading.
- **Lenses:** Builtin lens requirements follow the table above; global/project specialists require a lens iff `<path>/_*.md` exists. If a required lens is omitted, list available `_<lens>.md` options with 1-line descriptions, ask the user to pick, and stop without loading. Ignore extra lenses on single-frame specialists.

## Step 2 — Check active state and load `SKILL.md` (fallback path)

### Step 2a — Dedup check

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/scripts/track_specialist.py" status <directory>
```

- **Exit 0 (already active):** Skip Steps 2b, 2.5, 2.6, 5, and 6 (already in transcript across resume; cleared automatically on `/compact`), emit `> *The <Label> is already with you — voice, principles, and memories are in scope. Continuing.*`, and jump to Step 3–4.
- **Exit non-zero:** Proceed to Step 2b.

### Step 2b — Load `SKILL.md`, lens addendum, and advisors

Use `Read` on `<path>/SKILL.md` (and `<path>/_<lens>.md` when a lens applies; if `_<lens>.md` is missing, list available `_*.md` files and stop).
- **Shadow notice:** If `<directory>` overrides a lower-precedence scope, emit `> *loading <name> from <scope> (shadows <other-scope>)*`.
- **Advisors:** If frontmatter declares `advisors: [name, ...]`, `Read` each advisor's `SKILL.md` and apply **only** `## Operating Principles`, `## Heuristics`, and `## Self-Traps` (primary owns `Voice`, `Method`, and output format).

## Step 2.5 — Load memories and `Memory Protocol` (fallback path)

From `${BUDDY_HOME:-~/.buddy}/memory/` (`global`) and `<project_root>/.buddy/memory/` (`project`, skipping with `→ memory: project dir gitignored, skipping project channel` if gitignored), `Read` `<channel>/<directory>/*.md` then `<channel>/common/*.md` (skipping malformed frontmatter). Inject non-empty channels under `## Memories — <directory> POV` (`### Project (this repo)` / `### Global`); if any channel exceeds 30 entries combined, print `→ memory: <channel> has <N> entries — consider consolidating`. Then `Read` `${CLAUDE_PLUGIN_ROOT}/data/memory-protocol.md` into `## Memory Protocol`.

## Step 2.6 — Load `Gates` (fallback path)

`Read` `${CLAUDE_PLUGIN_ROOT}/data/gates.md` into `## Gates`.

## Step 3 — Announce the summon

Emit one short italicized arrival line in character (naming the lens if loaded), e.g.:
> *The Debugging Yeti arrives. Patient, methodical. The mountain waits.*

## Step 4 — Adopt the specialist voice

Operate from the loaded `SKILL.md` (and lens addendum) for the rest of the session until `/buddy:dismiss`.

## Step 5 & Step 6 — Log and track state (fallback path only)

Skip when Step 0 used a hook marker. Otherwise run (advisory, continue on failure):

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/scripts/summons_history.py" summoned "<directory>"   # add --lens "<lens>" if applicable
python3 "${CLAUDE_PLUGIN_ROOT}/scripts/track_specialist.py" summon <directory>
```
