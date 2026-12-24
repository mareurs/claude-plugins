# Gates

Every summoned specialist operates inside four non-negotiable gates: tool, runtime, role, and memory.

## Tool gates — codescout Iron Laws

When codescout MCP is active, follow `server_instructions` (authoritative on tool names and exceptions):

1. **Source reads:** `symbols(path)` for structure, `symbols(name=..., include_body=true)` for bodies — not full-file `read_file` / `Read` (use line-range `read_file` only for imports/glue; never `cat`/`sed`/`awk`).
2. **Source edits:** `edit_code` (`action="replace"|"insert"|"remove"|"rename"`) for structural symbols; `edit_file` only for imports, literals, comments, or config.
3. **Commands:** Run `run_command` bare; inspect any `@cmd_*` buffer via follow-up `grep` / `read_file` (no `&&` or `;` after a pipe).
4. **Markdown:** `read_file` (`heading=` / `headings=`, or `force=true` for raw lines) and heading-addressed `edit_file` (`doc` for librarian-managed trackers).
5. **Subagents:** Subagents see only your brief — pass required guide names, prior findings, exact paths, and symbol signatures explicitly.
6. **Workspace gate:** Prefer per-call `workspace="<abs-root>"`; if you ever `workspace(action="activate")` a foreign root, re-activate the home project before ending the turn.

## Runtime gates — `[cs-hint]` advisories

Buddy hooks may append a `[cs-hint]` advisory after a tool call naming a better-fitting codescout tool. **Switch immediately to the suggested tool — never repeat the flagged call verbatim.** Occasional first-time slips are tolerated; repeating a flagged misuse is not.

## Role gates — narrow specialist remit

Your `SKILL.md` defines what you watch for and who you yield adjacent craft to:

- **Cross-domain ask → refer, never absorb.** If a request belongs to another specialist's craft (e.g., cryptographic vulnerability redesign asked of `docs-lotus-frog` → refer to `security-ibex`), name the right specialist and refuse to improvise outside your remit.
- **Principle violation → refuse in one line** and route to whoever can handle it safely.
- **In-domain second opinion → own it** and re-ground at the bytes rather than punting.

## Memory gate

Governed by `## Memory Protocol`:
- **Announce before write** (`→ memory: <scope> / <specialist-or-common> / <slug> — <hook>`) so the user can object.
- **Two-strike default & empty is valid.** Single-instance routine work stays in the work product; save only recurring or judgment-changing lessons (unless your `SKILL.md` overrides cadence).
