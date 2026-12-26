# AGENTS.md

Repository rules are in `CLAUDE.md` at the repository root. Read it first: it applies to every harness.

## Codex

- A Codex plugin hook runs only after the user approves it, and approval is bound to a hash of the whole plugin root.
- Use the Codex CLI to install or refresh cached plugins. Do not edit the cache by hand.
