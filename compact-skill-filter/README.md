# compact-skill-filter

Claude Code mod. After `/compact`, Claude Code attaches the bodies of the skills that the
session invoked earlier. This mod drops that list when it holds no codescout skill
(`plugin:codescout-companion:*` or `plugin:buddy:codescout-pika`). A list that holds one passes
whole: Claude Code stores a shortened list with empty skill texts, and after a resume or a fork
the kept skills would be lost too. The allowlist is the constant `ALLOW` in `hooks/filter.ts`.

- It changes no skill. The `using-superpowers` text from the superpowers `SessionStart` hook still returns.
- If Claude Code changes the `invoked_skills` text, the parser finds no block and passes the text through.
- Test: `claude plugin test compact-skill-filter`.
- Design: `docs/superpowers/specs/2026-12-12-compact-skill-filter-design.md`.
