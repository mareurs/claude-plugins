# Compact skill filter: design

Status: proposed (short design, small change).

## Intent

After `/compact`, Claude Code and the superpowers plugin put back skill bodies that the
session loaded before. Most of them are not about codescout and cost tokens (43 KB in one
measured case). The operator wants only codescout-related skills to come back. No skill of
ours is edited, and no third-party plugin is edited.

## Goals

- On compact, drop the non-codescout skill bodies from both reload channels.
- Keep the codescout skills: `plugin:codescout-companion:*` and `plugin:buddy:codescout-pika`.
- One place of change, in one mod.

## Non-goals

- No change to any skill, to buddy, or to the superpowers plugin.
- No change to what a fresh session (`startup`, `clear`) loads.
- No native setting: none exists (issues #15635, #85138 open or closed without one).

## Anti-goals

- A filter that damages the context when the text format changes. On a parse failure the
  filter must pass the text through unchanged.

## Measured facts (probe `compact-skill-probe`, 2026-12-12)

- Channel 2, the engine's `invoked_skills` attachment, reaches `on('prompt.attachment')`
  with `origin.kind = engine`. The text starts with a fixed header. Each skill then holds a
  line `### Skill: <name>`, a line `Path: plugin:<plugin>:<skill>` or `Path: bundled:<skill>`,
  the body, and a `---` separator.
- Channel 1, the superpowers `SessionStart` hook (`matcher: startup|clear|compact`), reaches
  the same event with type `hook_additional_context`, origin `hook`. The text starts with
  `SessionStart hook additional context: <EXTREMELY_IMPORTANT>`.
- `reconnaissance` is not in `invoked_skills`. buddy re-injects it by its own hook.

## Approaches

- **A. Mod with an allowlist filter on `prompt.attachment` (chosen).** One module, both
  channels, no edit of any plugin. Costs: depends on the text format; one install per profile.
- B. As A, with a one-line stub per dropped skill. Rejected: adds text; the skill listing
  already names every skill.
- C. Rewrite messages in `session.compact`. Rejected: heavier, touches the whole transcript,
  and does not stop the reload after compaction.
- D. Patch the superpowers `matcher` to `startup|clear` in six profiles. Rejected: covers
  channel 1 only, is lost on plugin update, writes outside the repo.

## Design

Location: `/home/marius/.claude-kat/dev-mods/<session id>/compact-skill-filter/`, outside the
repo. It replaces the probe `compact-skill-probe`. Shipping it in the repo is a later
decision.

Hook: `on('prompt.attachment', async ($, e, next) => ...)`.

- `e.type === 'invoked_skills'`: split the text at `### Skill:` lines. Keep the header and
  every block whose `Path:` matches the allowlist. If no block matches, return `{ text: null }`.
  If the text holds no `### Skill:` block, return it unchanged.
- `e.type === 'hook_additional_context'` and the text starts with
  `SessionStart hook additional context: <EXTREMELY_IMPORTANT>` and mentions `using-superpowers`
  or `You have superpowers`: return `{ text: null }`. It must not touch any other
  `hook_additional_context` text (the codescout and buddy hooks use the same type).
- Every other type: `return next(e)`.

Allowlist (one constant): `plugin:codescout-companion:` prefix, and `plugin:buddy:codescout-pika`.

Boundary change scenario: if Claude Code changes the `invoked_skills` text, the parser finds
no block and passes the text through. The cost is the old behaviour, not a broken context.

## Open point, for the builder

- Checked in the mod types: `e.origin` of a hook row holds `kind: 'hook'` and `event:
  'SessionStart'`, with no `startup`/`compact` source. The mod therefore sets a flag on the
  `session.compact` event and drops the superpowers text only while the flag is set. The
  plan's Task 2 step 1 finds the event that clears the flag. If the flag cannot be cleared
  safely, the mod filters channel 2 only and leaves channel 1 as is.

## Test

- Unit test of the splitter on `invoked-skills-full.txt` (kept as a fixture): the output holds
  only allowlisted blocks; a text with no block comes back unchanged.
- Live check: run `/compact` and read the probe-style log. Expected: `invoked_skills` is absent
  or holds codescout skills only.
