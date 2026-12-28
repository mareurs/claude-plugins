# Session Passover

Hand a live work thread to a fresh session. Write one only when a session is worth resuming; a finished session needs none.

## Write, find, close

**Author (outgoing session).** Create it with `doc`, so that the session start finds it (the file name, the tag and `active` all count):

```bash
codescout call doc '{"action":"create","kind":"tracker","status":"active","tags":["passover"],"topic":"<thread>","time_scope":"dated:YYYY-MM-DD","extra":{"origin_session_id":"<id>","branch":"<branch>"},"title":"Passover — <thread> — YYYY-MM-DD","rel_path":"docs/trackers/passover-<topic>-YYYY-MM-DD.md"}' --text body - <<'EOF'
…
EOF
```

The body fills the skeleton `docs/templates/passover-template.md` (State, Next actions, Working state, Anti-goals, Pointers). The template itself stays `draft`, or it shows up as a live thread. The session id is `$CLAUDE_CODE_SESSION_ID`, not `.codescout/cc_session_id` or `.buddy/.current_session_id`: those can name another session (memory `gotchas`).

**Discover (incoming session).** The session start names the active threads: the companion hook reads the frontmatter of `docs/trackers/passover-*.md`. The same by query:

```bash
codescout call doc '{"action":"find","kind":"tracker","filter":{"and":[{"tags":{"contains":"passover"}},{"status":{"eq":"active"}}]}}'
```

One result: resume it. Several: pick by `topic` and `branch`. Always do step 1 of "Next actions" (verify the state) before you act.

**Consume.** When it is done, set `status: archived` (`doc` `action: "update"`), append `## Consumed — YYYY-MM-DD`, and move the file into `docs/trackers/archive/` with `doc` `action: "move"`, never with a bare `git mv`: the move also corrects the citations.
