---
kind: entry
status: open
title: 'session-bridge fork guard with --read-root: known small gaps, no escape found'
created: 2026-12-31
entry_kind: bug
log:
- '2026-12-31 open created codescout:07c750bc-72fa-4043-b640-cd9ea8ea8bd4'
severity: low
status_since: 2026-12-31
---

Left on purpose after the reviews of session-bridge 0.11.0 (`session-bridge/mcp-server/src/read_roots.rs`, `ask.rs`). No path outside the folders was reached through any of them.

- **Secret names.** `prod.env~` and `credentials.tsv` are still readable. In the other direction, `*.env.*` also refuses a harmless `process.env.d.ts`.
- **A file that git ignores but has a plain name** is readable inside a folder. The README says so.
- **`can_be_dot_dot`** does not see `[].][].]/` and `??/`, and refuses `[0-9][0-9]/*.md` with a reason that misleads.
- **Nested roots:** the first root that matches decides, so the order of `--read-root` matters.
- **The wrapper text** does not tell the fork that a Grep over a folder skips secret-like names (`.claude-plugin/`, `*.pub`). The fork may take an empty result for "not there".
- **Naming:** `roots` means the allowed folders in `ask.rs`, and the discovery roots in `ask_target`.

**Take it up when** a real fork is misled by one of them, or a secret file with such a name appears in a folder that is handed over.
