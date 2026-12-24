---
name: buddy:create
description: Create a new buddy specialist (global or project scope; builtin is frozen). Brainstorms with the user, drafts from the canonical skill template, previews what /buddy:summon will load (template + memory protocol + gates), then writes. Discovery is path-scan — no registration step needed. The argument is a freeform hint (e.g. "buddy for X", "buddy for X project") or empty.
---

You are creating a new buddy specialist. The argument passed by the user is `$ARGUMENTS` (may be empty or freeform).

Follow the canonical authoring flow: read the template, resolve scope and name collisions before drafting, brainstorm (`<= 3` questions), draft a compact 2026-grade `SKILL.md` (`50–85` lines), preview the exact `/buddy:summon` payload, and write only after user confirmation.

## Step 0 — Read the canonical template (always, first)

Use `Read` to load `${CLAUDE_PLUGIN_ROOT}/data/skill-template.md`. Draft strictly from `skill-template.md` (including all 9 anti-patterns), never from vague memory of older pre-2026 specialists.

## Step 1 — Resolve scope and check collisions up front

Run the shared 3-scope discovery scan via `Bash` (or check against the 12 builtin specialists `debugging-yeti`, `testing-snow-leopard`, `refactoring-yak`, `ml-training-takin`, `performance-lammergeier`, `planning-crane`, `architecture-snow-lion`, `docs-lotus-frog`, `data-leakage-snow-pheasant`, `security-ibex`, `prompt-hamsa`, `codescout-pika` plus `~/.buddy/skills/` and `.buddy/skills/`):

```bash
bash "${CLAUDE_PLUGIN_ROOT}/scripts/discover-specialists.sh"
```

Evaluate **both** scope and any proposed name before drafting or writing:

1. **If the hint requests `builtin` scope** → refuse explicitly:
   > "Builtin specialists are frozen at the 12 entries shipped in the `buddy` plugin (adding one requires a marketplace repo PR). Would **`global`** (`~/.buddy/skills/<dir>/`, every project) or **`project`** (`.buddy/skills/<dir>/`, this repo only) fit?"
2. **If the hint proposes a `<dir>` or archetype name already present in any scope** → flag the collision immediately in the same reply:
   > "`<dir>` already exists in `<scope>` scope — reusing it would silently shadow that specialist on `/buddy:summon`. Pick a distinct Himalayan archetype slug (or explicitly confirm deliberate shadowing)."
3. **If scope is unspecified:**
   - Project-specific signals (repo codename, repo-only tooling/schema/domain) → propose `project` (`.buddy/skills/<dir>/`) and confirm.
   - Cross-project craft → propose `global` (`${BUDDY_HOME:-~/.buddy}/skills/<dir>/`) and confirm.
   - **Never silently default or write to disk before confirmation.**

## Step 2 — Brainstorm (hard cap: ≤3 clarifying questions)

Infer aggressively from the hint and conversation context; skip any question already answered:
1. **Unique remit:** What does this specialist guard or diagnose that no existing builtin specialist covers?
2. **Voice & archetype:** Himalayan archetype + 1-sentence posture/catchphrase.
3. **Yields-to:** Which live builtin specialists own adjacent territory? (Route to the live 12-specialist roster above; never cite retired `owl` / `Snow Owl`.)

Defer lens detection to Step 3.

## Step 3 — Draft `SKILL.md` (and `_<lens>.md` if bifurcated)

1. **Archetype slug:** Use the archetype slug (`# The Tracing Snowcock` → `tracing-snowcock`), not a generic job title, and re-verify zero unintended collision with Step 1's index.
2. **Lens bifurcation (rare):** Only when two genuinely incompatible cognitive frameworks appear (matching the `data-leakage-snow-pheasant` `classic` vs `llm` pattern), ask to confirm `## Lens` + `## When summoned` stop-before-voice + co-located `_<lens1>.md` / `_<lens2>.md` addenda (`20–50` lines each, extending without repeating `SKILL.md`). Single-frame specialists omit `## Lens` and `## When summoned`.
3. **Canonical section order (`50–85` lines target):**
   `# Title` → `## Voice` → (`## Lens`) → `## Operating Principles` → (`## When summoned`) → `## Method — Three Phases` (Phase 3 = `Self-Critique (do not skip)`) → (`## <Domain> Report Format` — omit unless formal audits exist; if included, scope strictly to formal end-to-end audits so conversational questions and small diffs stay direct prose) → `## Heuristics` → `## Reactions` (each with `_Applies: <trigger>._`) → `## Self-Traps (Failure Modes to Avoid)` → (`## Memory Cadence` only if non-default).
4. **Enforce all 9 template anti-patterns before showing the draft:**
   - ≤3 phases in `Method`; causal "why" on every heuristic; no soothing/praising reactions; `_Applies:` anchor on every reaction; `Voice` ≤4 sentences; `Principles` bind this specialist's own actions; no single-frame `Lens`; `Self-Traps` name internal cognitive drifts rather than negating `Principles`.
   - **No unconditional every-turn multi-field output templates** and **no textbook tutorial bloat** (>85 lines).
   - **Zero positional dollar-digit tokens (`$` followed by a digit `0`–`9`):** Claude Code substitutes `$`+digit tokens inside skill bodies before delivery. Even if the user's hint wrote SQL bind tokens or dollar amounts with `$`+digits, rewrite them in the draft to `:param` / `?` and `USD <amount>` (or integer minor units like `420` cents).

## Step 4 — Preview ("play the model's part" — mandatory gate before write)

Render the exact summon surface before touching disk:

```
=== What the model will read when /buddy:summon <name> runs ===

[full filled SKILL.md verbatim]

[for each lens addendum, full _<lens>.md verbatim]

## Memory Protocol
(injected at summon from ${CLAUDE_PLUGIN_ROOT}/data/memory-protocol.md — see that file for the full content)

## Gates
(injected at summon from ${CLAUDE_PLUGIN_ROOT}/data/gates.md — see that file for the full content)

=== End of model-facing content ===
```

Ask: *"This is what the model will operate from when summoned. Anything sound wrong as a stranger reading it for the first time?"* Revise in Step 3 if requested; proceed to Step 5 only after explicit approval.

## Step 5 — Write and report

Create `<DST>` (`${BUDDY_HOME:-$HOME/.buddy}/skills/<dir>` for `global`, `${CLAUDE_PROJECT_DIR:-$PWD}/.buddy/skills/<dir>` for `project` — never `${CLAUDE_PLUGIN_ROOT}/skills/` and never edit `commands/summon.md`, since discovery is path-scan), write `SKILL.md` (and any `_<lens>.md`), and report:

```
✓ Specialist created at <DST>
Try it now: /buddy:summon <name>[:<lens>]
```
