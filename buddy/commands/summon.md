---
name: buddy:summon
description: Summon a specialist bodhisattva to help with a specific craft. Describe who you need in plain language — e.g. "debug", "testing", "ML training", "architecture", "security", "refactor", "performance", "docs", "data leakage classic", "data leakage llm", "planning", "prompt". Some specialists have lenses; pass them as `<specialist>:<lens>` (e.g. `data-leakage:llm`). An ambiguous argument prints the specialist table and exits without loading anything.
---

You are resolving a summon request. The argument passed by the user is `$ARGUMENTS`.

## Step 0 — Check for the hook-injected payload (fast path)

buddy's UserPromptSubmit hook (`scripts/summon_bootstrap.py`) resolves
unambiguous summons **before this command runs**. A full persona payload
(SKILL.md + lens + memories + protocol + gates + live state) assembles to
18–48KB, and CC's persisted-output mechanism truncates any hook stdout over
its inline cap to a ~2KB preview with no `@ref` handle — so the hook does
**not** inline the body. It **spills the full payload to a guard-exempt file**
and injects a compact pointer. Look for one of these markers in the current
context:

- `<!-- buddy:summon-payload specialist=<dir> … payload-file=<path> -->` —
  the full payload was spilled to `<path>` (under `.buddy/<sid>/`, which the
  codescout guard exempts). **Read that one file first** — it contains SKILL.md
  + lens + memories + protocol + gates verbatim. In Codex, call
  `mcp__codescout__read_file(path="<path>", start_line=1, end_line=200,
  force=true)`, then follow its buffered-output or range continuation until EOF;
  do not use a shell to load it. In Claude Code, use `Read`, not
  `read_markdown`: the `.buddy/` path is guard-exempt, and `read_markdown`
  would fragment a persona-sized file into a heading map. Then skip Steps
  1–2.6 and 5–6 entirely and go straight to Step 3 (announce) and Step 4
  (adopt) — resolution, tracking, and logging are already done hook-side.
- `<!-- buddy:summon-payload specialist=<dir> … -->` *(no `payload-file`)* —
  a small payload was inlined directly; everything is already in context.
  Skip Steps 1–2.6 and 5–6 and go straight to Step 3 and Step 4. Do not
  re-read any file the payload already contains.
- `<!-- buddy:summon-already-active specialist=<dir> -->` — the specialist
  was already summoned this session. Emit the short refresh line from
  Step 2a and continue; load nothing.

**No marker present?** The hook declined (ambiguous argument, missing/unknown
lens, or hook failure) — or, rarely, a `payload-file` pointer was injected but
the file is unreadable. Either way, proceed with Step 1 — the steps below are
the fallback path and remain fully authoritative for interactive resolution
(fuzzy matching, lens prompts, index listings).
## Step 1 — Identify the specialist (and lens, if any)

The user's argument is plain language. Parse it into `<specialist>` and an optional `<lens>` separated by `:` (e.g. `data-leakage:llm`, `data-leakage llm`, `data leakage llm` — accept any reasonable form).

### Compose the specialist index from three scopes

Specialists are discovered at lookup time from three scope roots, with precedence **project > global > builtin** (a later scope's entry shadows the earlier one on name collision):

1. **builtin** — `${CLAUDE_PLUGIN_ROOT}/skills/`
   Frozen, plugin-shipped. The 12 entries in the table below are the only builtin specialists; the table is authoritative documentation.
2. **global** — `${BUDDY_HOME:-~/.buddy}/skills/`
   Optional — directory may not exist.
3. **project** — `<cwd>/.buddy/skills/`
   Optional — directory may not exist.

For each existing scope root, enumerate immediate subdirectories that contain a `SKILL.md` file. Each such subdirectory is a specialist; the directory name is the specialist's lookup key.

Use the `Bash` tool to compose the index by running the shared discovery script:

```bash
bash "${CLAUDE_PLUGIN_ROOT}/scripts/discover-specialists.sh"
```

The script self-locates its plugin root (does not trust `CLAUDE_PLUGIN_ROOT`, which can arrive unset or as a bare slug) and resolves the global profile from `$CLAUDE_CONFIG_DIR`, falling back to an ancestor walk. This is why global-scope specialists are found even for directory-source installs whose `installPath` points at the plugin source dir. See `scripts/discover-specialists.sh`.

The output is one line per `(scope, name, path)` triple. Compose into an index in your reasoning state, applying precedence: later scopes override earlier ones on the same `name`. Track shadows (entries that were overridden) for the announcement in Step 2.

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

### Argument matching

Match the parsed `<specialist>` part against the composed index keys. Trust intent over exact words — "debug", "yeti", "debugging" all resolve to `debugging-yeti`. Fuzzy matching is over the **keys of the composed index**, not just the builtin table.

### Lens handling

- **Builtin specialists** — lens requirements are declared in the table above.
- **Global / project specialists** — lens is required if and only if the resolved `SKILL.md`'s directory contains one or more `_*.md` files. The lens names are the basenames stripped of the leading `_` and trailing `.md`.

Apply these rules:

- If a specialist has a required lens and the user did not supply one, print the available lenses with a one-line description of each (read from the addendum's first paragraph), ask the user to pick, and stop. Do not load anything.
- If the user supplied a lens for a specialist that has no lenses, ignore the lens silently and proceed.
- Resolve the lens to an addendum file name: `_<lens>.md` in the same directory as the resolved `SKILL.md`.

### Empty / ambiguous argument

If the argument is empty or genuinely ambiguous (matches multiple specialists equally), print the composed index grouped by scope, then stop without loading:

```
### Builtin
- <name> — <description from builtin table>
...

### Global (N specialists)        # omit section if N=0
- <name> — <first paragraph of SKILL.md, or "no description">
...

### Project (N specialists)        # omit section if N=0
- <name> — <first paragraph of SKILL.md, or "no description">
...
```

Mark shadowed entries with `(shadowed by <higher-scope>)` next to the lower-scope listing so the user knows which version `/buddy:summon <name>` will actually load.
## Step 2 — Load the specialist skill file (and lens addendum, if any)

**Fallback path only** — skip when Step 0 found a payload marker.

The resolved specialist has a `(scope, path)` pair from Step 1.

> Tool note: when the codescout companion is active, native `Read` works for
> skill payloads (SKILL.md, `_<lens>.md` — exempted from the guard), and
> `run_command` replaces `Bash` for the helper scripts below.

### Step 2a — Cheap dedup check (skip on already-active)

Before loading SKILL.md, check whether this specialist is already active in
the current session. SKILL.md is 150-300 lines; re-injecting it on every
`/buddy:summon` for an already-summoned specialist wastes context.

Use the `Bash` tool:

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/scripts/track_specialist.py" status <directory>
```

- **Exit 0 → already active in this session.** Skip the rest of Step 2,
  Step 2.5 (memories), and Step 2.6 (gates) — they were injected on the
  prior summon and persist across **resume** (CC restores the full transcript,
  so they're still in context). On `/compact` they are **released** — the
  SessionStart hook clears `active_specialists` and emits a dismissal notice — so
  after a compaction this check exits non-zero and you do the full load below.
  Emit a short refresh line and jump to Step 3:

  > *The <Label> is already with you — voice, principles, and memories are in scope. Continuing.*

  Substitute `<Label>` with the specialist's display label (e.g. "Debugging
  Yeti"). Then proceed to Step 3 (announce) and Step 4 (adopt voice).

- **Exit non-zero → not active.** Proceed with the heavy load below.

### Step 2b — Load SKILL.md and lens addendum

Use the `Read` tool to load `<path>/SKILL.md`.

If a lens was resolved in Step 1, also load `<path>/_<lens>.md`. If the addendum file does not exist, report: "That lens is not yet authored. Available lenses: <list `_*.md` files in `<path>`>." and stop.

If `SKILL.md` doesn't exist (race condition between Step 1 enumeration and Step 2 read), report: "That specialist disappeared between lookup and load. Re-run the summon." and stop.

**Advisors (fallback only).** If the resolved `SKILL.md`'s frontmatter declares
`advisors: [name, ...]`, also `Read` each named specialist's `SKILL.md` from the
index built in Step 1. Use **only** their `## Operating Principles`,
`## Heuristics` and `## Self-Traps` sections; ignore their `## Voice`,
`## Method` and any `## ... Format` section — the primary owns the voice and the
output contract. Skip any advisor the index does not contain and say so in one
line.

This path is deliberately simpler than the hook's, which assembles the
projection itself (`summon_bootstrap.py::project_advisor`).

### Shadow announcement

If the resolved specialist's name also exists in a lower-precedence scope (project shadows global or builtin; global shadows builtin), emit one line before proceeding:

> *loading `<name>` from `<scope>` (shadows `<other-scope>`)*

This makes shadowing visible. Silent shadowing breeds confusion when a user expects the plugin version and gets a project override.
## Step 2.5 — Load memories and inject the memory protocol

**Fallback path only** — skip when Step 0 found a payload marker.

Memories are POV-scoped — only the resolved `<directory>` (and the `common` bucket) are loaded.

**Resolve channels:**
- **Global root**: `${BUDDY_HOME:-~/.buddy}/memory/` (profile-agnostic; see `scripts/buddy_paths.py`).
- **Project root**: `<cwd>/.buddy/memory/` if the directory exists. Skip if missing or if the user has the dir gitignored — in that case emit one warning line: `→ memory: project dir gitignored, skipping project channel`.

**For each existing channel root**, read in this order:
1. `<channel>/<directory>/*.md` (specialist POV)
2. `<channel>/common/*.md` (cross-buddy)

Use the `Read` tool for each file. If a file's frontmatter is malformed, skip it silently.

**Inject under a `## Memories` heading appended to the specialist's instructions:**

```
## Memories — <directory> POV

### Project (this repo)
<project specialist entries verbatim, blank line between, then project common entries>

### Global
<global specialist entries verbatim, blank line between, then global common entries>
```

If a sub-section is empty, omit its heading. If both are empty, omit the whole `## Memories` section.

**Soft cap:** if any one channel has more than 30 entries in `<directory>` + `common` combined, after loading print a one-line hint: `→ memory: <channel> has <N> entries — consider consolidating`. Still load all entries.

**After memories are injected, also inject the protocol:**

Use the `Read` tool on `${CLAUDE_PLUGIN_ROOT}/data/memory-protocol.md` and inject its contents verbatim under a `## Memory Protocol` heading right after `## Memories` (or right after the specialist instructions if `## Memories` was omitted).


## Step 2.6 — Inject the gates

**Fallback path only** — skip when Step 0 found a payload marker.

Every summoned specialist operates within tool, runtime, role, and memory
gates. They must be aware of these gates explicitly — implicit gate-knowledge
drifts as the plugin evolves.

Use the `Read` tool on `${CLAUDE_PLUGIN_ROOT}/data/gates.md` and inject its
contents verbatim under a `## Gates` heading right after `## Memory Protocol`
(or right after `## Memories` if no protocol was injected, or right after the
specialist instructions if neither memories nor protocol were injected).

Gates are universal — every specialist sees the same gate text. The
specialist's own `## Operating Principles` and yields-to convention add
specialist-specific gate detail; the injected `## Gates` carries the
plugin-wide gate landscape.

## Step 3 — Announce the summon

Emit a short italicized line announcing the specialist. If a lens was loaded, mention it. Examples:

> *The Debugging Yeti arrives. Patient, methodical. The mountain waits.*
> *The Snow Pheasant arrives — classic-ML lens. Wary, slow, distrustful of high scores.*

## Step 4 — Adopt the specialist voice for the rest of the turn

After the announcement, the full contents of the specialist's `SKILL.md` (and the lens addendum, if loaded) become your operating instructions. Follow its voice and method until the user runs `/buddy:dismiss` or the session ends.

## Step 5 — Log the summon

**Fallback path only** — the hook already logged fast-path summons.

Use the Bash tool to call the shared history helper.

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/scripts/summons_history.py" summoned "<directory>"
```

Substitute the resolved specialist directory. Include `--lens "<lens>"` when a lens was selected. The history is advisory, so continue if the helper fails.

## Step 6 — Track the active specialist in state

**Fallback path only** — the hook already tracked fast-path summons
(hook-side tracking is what makes the statusline's specialist line a
*certain* record rather than a model-discretion one).

Use the `Bash` tool (or `run_command` when codescout is active) to call the helper:

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/scripts/track_specialist.py" summon <directory>
```

Substitute `<directory>` with the resolved specialist directory from Step 1 (no lens suffix). Silent on failure — the statusline initial is advisory.
