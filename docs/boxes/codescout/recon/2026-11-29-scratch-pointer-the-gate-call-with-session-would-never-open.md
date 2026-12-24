---
kind: entry
status: done
title: 'scratch-pointer: the gate call with --session would never open on a fresh session'
closed: 2026-12-24
created: 2026-11-29
entry_kind: win
log:
- '2026-11-29 open created codescout:8c541498-0714-4837-82e3-307dbc08b5d7'
- '2026-12-24 open -> done codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

**What happened:** the spec docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md (b972e6c3) gated the hook text on `codescout box scratch --session <id> list --json`. In the codescout branch feat/scratch-box-20261129, `--session` sets own = false (src/cli/boxes/scratch.rs run_in), and a missing box of another session is NOT DONE (Scratch::missing). A fresh session has no box, so the teaching line would never show. Also, Session::from_env gives no session when CLAUDE_CODE_SESSION_ID and CODEX_SESSION_ID are both set (src/cli/boxes/core.rs from_ids).

**What I did:** before writing the plan, read run_in, Scratch::missing and Session::from_ids; changed the spec to pass the id in the child's environment, exactly one of the two variables.

**Worth keeping:** a gate that probes "does the verb exist" must use the call shape that succeeds on an empty state; read the empty-state branch before choosing the probe. Without the scout, every test with a fake binary would have passed and the live hook would have stayed silent.

## Closed

The work it describes has ended. The hook passes the session in the environment of the child.

Evidence: codescout-companion/hooks/scratch-pointer.mjs
