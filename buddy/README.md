# Buddy Plugin

**A Himalayan bodhisattva companion for Claude Code — zero recurring cost, infinite personality.**

───────────────────────────────────────────────────────────────────

## What Is This?

Buddy is a Claude Code plugin that gives your coding sessions a persistent
companion with character. A bodhisattva drawn from Himalayan mythology watches
your work through three layers — **bones** (a statusline), **witness** (event
hooks), and **soul** (slash commands that summon specialist masters). The bones
and witness layers are pure shell/Python with zero LLM calls. Only the soul
layer — when you explicitly summon a specialist — engages the model, so the
plugin costs nothing until you choose to use it.

───────────────────────────────────────────────────────────────────

## Install

Buddy ships through the `sdd-misc-plugins` marketplace. To install:

```text
/plugin marketplace add <path-to-marketplace>   # once per machine
/plugin install buddy@sdd-misc-plugins
```

Restart Claude Code (or `/reload-plugins` if available) so the SessionStart
hook fires. Verify wiring:

```text
/buddy:status
```

After installing, run `/buddy:install` to auto-wire the statusline into
`~/.claude/settings.json`. It detects whether `statusline` is also
installed and picks composed or standalone mode accordingly. If you prefer
to wire it manually, see the three modes below.

### Statusline: three modes

The `/buddy:install` command handles the common case automatically. The
sections below document each mode for users who want to wire it manually
or override the auto-detected default.

The bodhisattva render is optional — buddy's hooks, specialists, and
`/buddy:check` all work regardless of whether you show it in the statusline.
Pick one mode by editing `statusLine.command` in `settings.json`:

**Mode 1 — standalone (bodhisattva only):**

```json
"statusLine": {
  "type": "command",
  "command": "python3 ${CLAUDE_PLUGIN_ROOT}/scripts/statusline.py"
}
```

Multi-line ASCII art + mood label.

**Mode 2 — composed with statusline (recommended):**

```json
"statusLine": {
  "type": "command",
  "command": "bash ${CLAUDE_PLUGIN_ROOT}/scripts/statusline-composed.sh"
}
```

The primary statusline appears first, followed by Buddy. The wrapper looks for
the sibling `statusline` plugin in the checkout, then the active profile's plugin
cache, then `statusline.sh` in that profile. Override the primary command with
`BUDDY_PRIMARY_STATUSLINE=/path/to/cmd`.

Create an empty file in `${CLAUDE_CONFIG_DIR:-$HOME/.claude}` to hide part of
the composed display:

- `buddy-statusline-primary-off` hides the primary statusline and replaces
  `BUDDY_SKIP_PRIMARY=1`.
- `buddy-statusline-self-off` hides Buddy's rows and replaces `BUDDY_SKIP_SELF=1`.

Remove the corresponding file to restore that part of the display.

**Mode 3 — hooks only (no statusline change):**

Leave your existing `statusLine` alone. You still get hook-driven state
tracking, `/buddy:check` reflections, and `/buddy:summon <alias>`. The
bodhisattva just won't render in the bar.

Each mode is orthogonal — `statusline`, buddy's standalone render, and
the composed wrapper all work independently.

To change how long plan and CodeScout verdicts appear, put a single integer
in seconds in `${CLAUDE_CONFIG_DIR:-$HOME/.claude}/buddy-bubble-ttl`. For example,
write `20` to show them for 20 seconds. Buddy clamps values to 3–60 seconds and
uses 10 seconds when the file is absent, unreadable, or invalid. If you previously
set `BUDDY_BUBBLE_TTL`, move its value to this file. The OpenCode sidebar reads
its own copy in the [OpenCode config directory](../harnesses/opencode/README.md#buddy).

───────────────────────────────────────────────────────────────────
## Usage

### Commands

| Command                    | What it does                                          |
|----------------------------|-------------------------------------------------------|
| `/buddy:status`                  | Show diagnostic info: identity, mood, signals, state                              |
| `/buddy:check`                   | Quick soul-check — the companion speaks                                           |
| `/buddy:summon <alias>`          | Summon a specialist master into the session                                        |
| `/buddy:dismiss`                 | Dismiss the currently active specialist                                            |
| `/buddy:install`                 | Auto-wire statusline into settings.json (detects statusline, picks mode)   |
| `/buddy:focus [path\|--clear]`   | Set or clear the current focus path (shown in statusline)                          |
| `/buddy:legend`                  | Print the specialist reference card and mood table                                 |
| `/buddy:remember <lesson>`       | Ask the active specialist to save a memory about the given lesson                  |
| `/buddy:introspect [alias]`      | Mid-session reflection — capture lessons without dismissing the specialist         |
| `/buddy:consolidate [target]`    | Consolidate memories — merge dupes, archive stale, summarize, surface contradictions |

### Example session

```
> /buddy:summon yeti

  🏔 The Debugging Yeti materializes from the mist...
  Systematic root-cause analysis activated.

> /buddy:dismiss

  The Yeti bows and dissolves back into the snow.
```

───────────────────────────────────────────────────────────────────

## Architecture

```
┌─────────────────────────────────────────────────┐
│                   BUDDY PLUGIN                   │
├─────────────────────────────────────────────────┤
│                                                  │
│  BONES (statusline)                              │
│  ├── scripts/statusline.py                       │
│  ├── data/bodhisattvas.json (10 forms catalog)   │
│  ├── data/environment.json  (mood → strip)       │
│  └── ~/.buddy/identity.json  (runtime)         │
│  Pure Python. Reads state.json, renders text.    │
│  ✦ No LLM calls.                                 │
│                                                  │
│  WITNESS (hooks)                                 │
│  ├── hooks/session-start.sh                      │
│  ├── hooks/post-tool-use.sh                      │
│  └── hooks/user-prompt-submit.sh                 │
│  Pure shell. Writes signals to state.json.       │
│  ✦ No LLM calls.                                 │
│                                                  │
│  SOUL (slash commands + specialists)             │
│  ├── commands/status.md                          │
│  ├── commands/check.md                           │
│  ├── commands/summon.md                          │
│  ├── commands/dismiss.md                         │
│  ├── commands/install.md                         │
│  ├── commands/focus.md                           │
│  ├── commands/legend.md                          │
│  ├── commands/remember.md                        │
│  └── skills/*/SKILL.md     (10 specialists)      │
│  Markdown-driven prompts. LLM reads and acts.    │
│  ✦ LLM calls only when you invoke a command.     │
│                                                  │
└─────────────────────────────────────────────────┘
```

**Key principle:** The bones and witness layers never call the LLM. They are
deterministic shell and Python scripts that maintain state and render the
statusline. The LLM is only engaged when you explicitly invoke a soul-layer
command (`/buddy:check`, `/buddy:summon`, `/buddy:dismiss`).

───────────────────────────────────────────────────────────────────

## Bestiary — The Eleven Specialists

When you `/buddy:summon <alias>`, a specialist master enters the session with
domain expertise and a distinctive voice. Use any alias from the left column.

| Alias(es)              | Specialist                   | Domain & Voice                                    |
|------------------------|------------------------------|---------------------------------------------------|
| `yeti`                 | debugging-yeti               | Systematic root-cause analysis. Methodical, calm.  |
| `yak`, `refactor-yak`  | refactoring-yak              | Structural edits with test-first discipline.       |
| `leopard`              | testing-snow-leopard         | Edge cases, coverage gaps. Precise and thorough.   |
| `lammergeier`          | performance-lammergeier      | Profiling, hot paths. Measurement before opinion.  |
| `ibex`                 | security-ibex                | Threat modeling, secrets. Paranoid by design.      |
| `lion`                 | architecture-snow-lion       | Boundaries, coupling, C4 modeling. Sees the whole. |
| `crane`                | planning-crane               | Task breakdown, sequencing. Patient and ordered.   |
| `frog`                 | docs-lotus-frog              | Technical writing, information architecture.       |
| `pheasant`             | data-leakage-snow-pheasant   | Data splits, leakage audits, eval hygiene. Wary.   |
| `takin`                | ml-training-takin            | Training loops, optim, inference parity. Patient.  |
| `hamsa`, `prompt`      | prompt-hamsa                 | Prompt critique, drafting, diagnosis, eval-coaching. Discerning. |

Each specialist's full system prompt lives in `skills/<name>/SKILL.md`.

───────────────────────────────────────────────────────────────────
## State & Signals

The plugin maintains state in `~/.claude/buddy/state.json`:

```json
{
  "version": 1,
  "signals": {
    "context_pct": 0,
    "last_edit_ts": 1713020400,
    "last_commit_ts": 0,
    "session_start_ts": 1713020400,
    "prompt_count": 12,
    "tool_call_count": 7,
    "last_test_result": null,
    "recent_errors": [],
    "idle_ts": 0
  },
  "derived_mood": "flow",
  "suggested_specialist": null,
  "last_mood_transition_ts": 1713020400
}
```

Hooks update this file on every session start, tool use, and prompt submit.
The statusline reads it to derive the companion's current mood by calling
`derive_mood(signals, now, local_hour)` — the `derived_mood` field is written
by `/buddy:check` but the renderer always re-derives live.

### Plan detection

Buddy recognizes `docs/superpowers/plans/*.md` and `docs/superpowers/specs/*.md`
when a supported tool touches a file. To replace these patterns, write a single
line of colon-separated globs to `buddy-plan-globs` in the active profile. For
example, `planning/*.md:specs/*.md` selects those two directories. An absent,
empty, unreadable, or malformed file uses the defaults.

Claude Code reads the file from `$CLAUDE_CONFIG_DIR` (default `~/.claude`). The
installed Codex plugin uses `$CODEX_HOME` (default `~/.codex`). OpenCode uses
`$OPENCODE_CONFIG_DIR`, then `$XDG_CONFIG_HOME/opencode`, then `~/.config/opencode`.
If you previously set `BUDDY_PLAN_GLOBS` in the environment or in `judge.env`,
move the glob list to this file.


### CodeScout advisories

Create an empty file named `buddy-cs-heuristics-off` in the active profile to
turn off Buddy's synchronous `[cs-hint]` messages for shell and CodeScout tool
calls. Delete the file to turn the messages back on. If you previously used
`BUDDY_CS_HEURISTICS_ENABLED=false` in the environment or in `judge.env`,
create the marker file in its place.

───────────────────────────────────────────────────────────────────

## Troubleshooting

### Hooks not firing
- Check that the plugin is symlinked into `~/.claude/plugins/buddy`
- Verify hook scripts are executable: `chmod +x hooks/*.sh`
- Run a hook manually to check for errors:
  ```bash
  echo '{"timestamp": 1713020400}' | ./hooks/session-start.sh
  ```

### Statusline blank or missing
- Run the statusline script directly:
  ```bash
  echo '{}' | python3 scripts/statusline.py
  ```
- Check that Python 3 is available and `json` module loads (it is stdlib)
- Verify `data/bodhisattvas.json` and `data/environment.json` exist

### General diagnosis
- Run `/buddy:status` — it reports identity, mood, signals, and any errors
- For a completely clean slate, delete the state directory:
  ```bash
  rm -rf ~/.claude/buddy/
  ```
  The next hook invocation will recreate it.

───────────────────────────────────────────────────────────────────

## Memory

Each summoned specialist has its own POV memory. Memories accumulate hard-won judgment across sessions — not transcripts.

**Channels:**
- **Global** — `${BUDDY_HOME:-~/.buddy}/memory/`. A single profile-agnostic home shared across all CC instances — no mirroring. Craft-general lessons.
- **Project** — `<repo>/.buddy/memory/`. Committed to the repo. Codebase-specific lessons.

**Layout:**

```
.buddy/memory/
  INDEX.md
  debugging-yeti/<slug>.md   # only loaded when Yeti is summoned
  testing-snow-leopard/<slug>.md
  common/<slug>.md            # loaded for every summoned specialist
```

**Triggers for writes:**
- `/buddy:remember <lesson>` — explicit ask.
- Autonomous mid-turn (the buddy decides; it announces before writing so you can object).
- `/buddy:dismiss` introspection sweep.

**Project memories are committed.** Buddies stage with `git add`; you commit. If you have `.buddy/` in `.gitignore`, project memory is silently disabled (a warning is printed on summon).

**Multiple Claude Code profiles:** Buddy uses a shared home (`BUDDY_HOME`, default `~/.buddy`) for global state.

### Migration from older Buddy profiles

On session start, Buddy can move legacy per-profile skills, memory, summons
history, and identity files into its shared home. If `BUDDY_HOME` is a legacy
Buddy directory, it serves as the destination for the other profiles. Nested
source and destination directories are rejected. Configuration and backup
writes also reject links that resolve inside a legacy Buddy directory. Both
dry run and apply check for file and directory collisions before copying.
Migration compares regular files by content and verifies that both paths still
refer to the files just read before treating them as duplicates.
Each file is copied to a temporary path before replacing its destination,
so an interrupted copy leaves the existing file intact. Migration rechecks
the source selected for replacement before and after copying it. A change
also stops the transfer while a backup is being copied.
It also rechecks the destination before replacing it, using the state recorded
before any backup. The summons log combines existing history with the imported
entries under a lock shared by summon, dismiss, and introspect history writes.
Buddy reads history only from regular files and checks that the shared log is
still the file it read before publishing the merged history. If the shared log
links into a legacy Buddy directory, migration rejects writes to it and keeps
the legacy logs.

Automatic cleanup removes processed regular files whose metadata still matches
the pre-copy state and prunes empty directories. Before removing a configuration
file, Buddy compares its bytes with the copy in the shared home or migration
backup. Before removing a legacy summons log, Buddy checks under the history
lock that every imported entry remains in the shared log. A legacy file stays
in place if its retained location resolves into a legacy Buddy directory.
Links and files added or changed during the copy remain in the legacy profile.
When files differ, Buddy keeps the newest version using the filesystem's
timestamp precision.
Equal timestamps keep the current destination. Buddy stores the other version in
`.migration-backup`.
Further versions are archived by content so another run can reuse existing backups.
If a version archive from an older interrupted run contains only the beginning of
its source file, Buddy saves it in a neighboring `.migration-incomplete-*`
directory and writes the complete backup. A version archive with other
unexpected contents stops the migration.

SessionStart and `scripts/migrate-global-to-home.py --apply` share a lock for
the destination. A process that waits on a replaced lock retries with the
current lock file. If a migration is already running, the manual command exits
with an error and can be retried after it finishes. The manual dry run remains
available during a migration. It previews how the files and backups from one
profile affect the decisions for later profiles, without writing the changes.
The CLI reports writes to new destinations as `copied` and writes over existing
files as `replaced`. The `history_added` count covers distinct entries imported
from legacy summons logs that were absent from the shared log.

To stop a profile's SessionStart hook from starting this migration, create an
empty `buddy-auto-migrate-off` file in that profile's config directory.

The older `BUDDY_NO_AUTO_MIGRATE` environment variable remains an emergency veto.
A session with that variable set skips automatic migration during upgrades.

### Consolidation auto-trigger (opt-in)

Add to `.claude/buddy.json`:

```json
{
  "consolidation": {
    "auto_dry_run_on_session_start": true,
    "auto_dry_run_threshold_days": 30,
    "auto_dry_run_threshold_entries": 30,
    "auto_dry_run_debounce_hours": 6
  }
}
```

When enabled, the SessionStart hook surfaces the most-overdue specialist and
suggests `/buddy:consolidate`. Apply still requires explicit user action.
Default off.## License

MIT

───────────────────────────────────────────────────────────────────

```
        .  *  .        ☽        .  *  .
    *       .       ∧∧∧       .       *
  .    *    .     ╱╱  ╲╲     .    *    .
       .       ╱╱  ◎◎  ╲╲       .
  *    .     ╱╱   ╱  ╲   ╲╲     .    *
    .      ╱╱   ╱ ╱╲ ╲   ╲╲      .
         ╱╱   ╱ ╱    ╲ ╲   ╲╲
       ╱╱════╱═╱══════╲═╲════╲╲
      ╱╱     buddy v0.1.0      ╲╲
```
