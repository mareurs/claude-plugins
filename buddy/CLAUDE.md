# Buddy Plugin

Himalayan-aesthetic bodhisattva companion for Claude Code. 12 specialist masters on demand.

## Deep Context → codescout Memories

Read the topic before you change that part: `memory(action="read", topic="<topic>", project_id="buddy")`. Without `project_id` you get the topic of the repository root.

| Topic | Contents |
|---|---|
| `architecture` | Layers, hook flow, where state lives, which session a command changes, summon flow |
| `conventions` | State updates; what to edit for a new specialist, form or mood |
| `development-commands` | Tests, a safe hand run of a hook and of the statusline |
| `domain-glossary` | Bodhisattva, form, hatching, mood, signals, specialist, lens, fragment |
| `gotchas` | Silent failures and state that is not where you expect it |

## Iron Rules

Break things silently if violated:

- **Silent-on-failure**: hook handlers catch every exception, and `run.mjs` and `hook_dispatch.py` exit 0 on every path
- **Atomic writes**: `save_state` must use `mkstemp + os.replace` — never `open(path, 'w')`
- **Live mood**: `render()` always calls `derive_mood()` directly; the mood is not stored
- **Catalog sync**: a new form or mood needs edits in several files (topic `conventions`); a form that is only in `data/bodhisattvas.json` is never rolled
- **Run pytest** from `buddy/` before completing any change to `scripts/`

## Statusline ↔ codescout-companion marker contract

The statusline's `[recon]` badge and `skills:` line are fed by marker files under
`<project_root>/.buddy/<session_id>/`. buddy is the **reader**; the recon markers are
**written by the sibling `codescout-companion` plugin** — no shared code, the files are
the only contract. The session-id bridge is `.buddy/.current_session_id` (buddy-written;
equals CC's `session_id`), which the codescout-side writers read to resolve `<session_id>`.

| Marker file | Writer | Statusline effect (`scripts/statusline.py`) |
|---|---|---|
| `recon-loaded` | `codescout-companion/hooks/session-start.mjs` (every session) | dim `[recon]` — recon skill in scope |
| `recon-active` | recon `SKILL.md` Phase 1 touch (30-min mtime freshness) | bright `[recon•]` — scout in progress |
| `recon-counts.json` | `codescout-companion/.../recon_count.py` (Phase 3 bump) | `F<n>/W<n>` suffix inside the badge |
| `loaded_skills.json` | buddy `scripts/skill_ledger.py` (transcript scan on UserPromptSubmit) | `cs: …` line (slot 4, codescout skills) + `skills: …` line (slot 5, other skills) |

- **Renaming a marker or changing the `.buddy/<sid>/` path on either side silently breaks
  the badge** — no error, the badge just never appears. Change both plugins together.
- dim `[recon]` means "recon skill is available," **not** "recon was used" — `recon-loaded`
  is dropped on every codescout session start.
- The recon writers (`recon-active` touch, `recon_count.py --root .`) assume the agent's
  cwd is the project root (relative paths) — same assumption as buddy's `.current_session_id`.
- Tests: `tests/test_statusline.py` (badge state machine + skills render path),
  `tests/test_skill_ledger.py` (ledger scan), `<repo>/tests/test-recon-count.sh` (codescout-side writer).
## Plugin Development

Repo is the source for the `buddy` Claude Code plugin, in the `sdd-misc-plugins` marketplace. Which copy a session reads (the working tree or a versioned copy) is in the repo-root `CLAUDE.md` § Plugin Install Path.

### Applying a change

Release with one command from the repo root, never by hand: `./scripts/release.sh buddy [patch|minor|major|X.Y.Z]` (`NO_PUSH=1` keeps it local). Rules: repo-root `CLAUDE.md` § Version Management.

### Install (any user)

```
/plugin install buddy@sdd-misc-plugins
```

## Running Tests

```bash
python3 -m pytest tests/ -x -q
```
