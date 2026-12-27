# Conventions — buddy

The rules that break silently are in `buddy/CLAUDE.md` § Iron Rules.

## State updates

- A hook handler has the form `handle_<event>(event, path)` and the decorator `@updates_session_state`. It holds the session lock from load to save: hooks of one session overlap, and without the lock 9 of 96 updates were lost (2026-12-27). Outside a handler, wrap load and save in `with session_lock(path):`. The lock is not reentrant.
- A new signal needs a default in `state.default_state()`. Add it to `_SESSION_SCOPED_FIELDS` in `hook_helpers.py` if a new session must reset it.
- Read what a tool call answered with `hook_helpers.read_tool_result(event)`. The payload differs by tool and by harness, and a failed call arrives as PostToolUseFailure with `error` and no `tool_response`.
- Resolve the project with `buddy_paths.resolve_project_root(cwd)`. A cwd is not a project root.
- Guard an import that can fail at the smallest scope: one unguarded `import` in `run_session_start` stops the whole event.

## Add a builtin specialist

The builtin set is frozen; `/buddy:create` makes global and project specialists. If the set must change, edit all of these:

- `skills/<domain>-<animal>/SKILL.md`, with the sections of `data/skill-template.md` (its first paragraph also lists the roster).
- The routing tables in `commands/summon.md`, `dismiss.md`, `introspect.md` and `consolidate.md` (tested).
- `SPECIALIST_ROLE` in `scripts/statusline.py` (tested) and `SPECIALIST_SHORT` beside it (not tested).
- Not tested: `commands/legend.md`, `README.md`, and the count "12" in `plugin.json` and `buddy/CLAUDE.md`.

Lens files are `_<lens>.md` in the specialist directory. One such file makes the lens required.

## Add a form or a mood

- **Form:** `FORMS` in `scripts/bones.py`, `data/bodhisattvas.json`, `_FALLBACK_PERSONALITIES` in `scripts/identity.py`, `EXPECTED_FORMS` in `tests/test_data_catalogs.py` and the count in `tests/test_bones.py`. A form that is only in the JSON is never rolled. A new length of `FORMS` can change the form of every user who has not hatched. If you rename a form, a hatched `identity.json` keeps the old name and the figure disappears from the statusline.
- **Mood:** `derive_mood()` in `scripts/buddha.py`, the eyes of all forms in `data/bodhisattvas.json`, a strip in `data/environment.json`, `REQUIRED_MOODS` in the catalog test, and the table in `commands/legend.md`.

## Memory entries

The format, the scope choice and the announcement line are in `data/memory-protocol.md`. Project entries are staged, never committed. Global entries have one shared home and no mirror.
