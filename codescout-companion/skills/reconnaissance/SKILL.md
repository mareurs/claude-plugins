---
name: reconnaissance
description: Use before subagent dispatch, before editing code that changes a struct, function signature, or API contract, or after a tool response contradicts the plan, or when docs/trackers/reconnaissance-patterns.md exists and must move into the recon box. Files plan-drift frictions, wins and lessons in the project's recon box.
---

# /codescout-companion:reconnaissance

A **seam** is a place where your next action depends on the current shape of code you have not read this session: a struct's fields, a function's signature, an API's response, a tool's real output. Scout the seam before you act. When plan and reality disagree, file the gap in the project's recon box, where the next session can cite it.

## When to Use

- **Before a subagent dispatch.** Read the affected symbols and callers yourself; a drifted brief puts the drift in two contexts.
- **Before you edit a struct, function, method or API that you have not read this session.**
- **After a tool response disagrees with the plan:** an empty result where N were predicted, a compile error on plan code, a wrong field name.
- **Before you state a checkable fact** ("the field IS named Y") in a recommendation or a doc.

## When NOT to Use

- **A question about behavior** ("What does X do?"): answer from `symbols(name=..., include_body=true)`. No scout, no entry.
- **An edit with no decision:** whitespace, a comment typo. A markdown file that code embeds (`include_str!`) is not one.
- **A refactor request that names no shape** ("refactor X for readability"): ask whether public shapes may change; do not scout on speculation.
- **A seam you already scouted this session**, unless the source changed.

## Method — Four Phases

### Phase 1 — Scout

1. **Read the lessons first.** `codescout box recon lessons` (linked worktree: `codescout box --project <main> recon lessons`) prints each open lesson as `<Applies when>: <Rule> [[key]]`. Apply the ones that match your seam and cite the key when one changes what you do. `NOT DONE` or `NOT SHOWN`, no collection "recon": there is no box yet, go on. A `box migrate` refusal: the box exists, no `box new`.
2. **Set the statusline marker** (Claude Code only; the Codex status line has no recon marker). It shows `[recon]` for 30 minutes; skip it silently if it fails:

```bash
[ -z "${CODEX_SESSION_ID:-}${CODEX_THREAD_ID:-}" ] && SID="${CLAUDE_CODE_SESSION_ID:-$(cat .buddy/.current_session_id 2>/dev/null)}" && \
  [ -n "$SID" ] && mkdir -p ".buddy/$SID" && touch ".buddy/$SID/recon-active"
```

   `$CLAUDE_CODE_SESSION_ID` comes first because `.current_session_id` is last-writer and can name a peer session.
3. **Read the real shape.** The body: `symbols(name=..., include_body=true)`. The callers, when the shape changes: `references(symbol, ...)`. A tool or an external API: run the call once and read its output, not its docs.
4. **Check the traps.** Read `references/seam-classes.md` (native `Read`) when you are about to build a filed or proposed fix, repeat a reason for a deferral, delete something, or trust a diagnostic, a gate or an absence. It is short and sorted by those moments.

### Phase 2 — Compare

- **Match:** resume. No entry.
- **Match, but the scout found a hidden contract or a non-obvious shape that would have broken the work:** a win.
- **Gap:** plan drift is a friction.

### Phase 3 — Externalize

**Route the gap.** Plan drift (a plan, doc or memory disagrees with the code) and wins go to the recon box. A **tool friction** (a codescout tool, hook or box verb cost you calls) goes to this session's scratch box: `codescout box scratch add --kind friction --title "<one line>" --text body -`. Details: `references/tool-friction-routing.md`.

**Before you cite a result as evidence, name what it proves, then ask whether a broken world prints the same result.** An uncontended 10/10 is also what a racy test prints. If the check cannot show the failure, write down only what you established and leave the rest open.

**One call per entry.** It commits the entry and prints its key:

```bash
codescout box recon add --kind friction --title "<topic>: <one line>" --text body - <<'EOF'
**What happened:** <the plan said X; the code holds Y, with path:line>

**What I did:** <the workaround or the plan edit>

**Worth keeping:** <the lesson in one line, or "nothing">
EOF
```

Start the title with the work stream (`auth-refactor`), not the seam. `--kind win` takes the same body and must name the counterfactual: which file would have been edited wrongly, which test would have failed, how many round trips it saved. "Everything went smoothly" is a match, not a win. A title that a live entry holds is refused.

**Then count it** for the statusline badge (`<skill-dir>` is the base directory printed when the skill loaded):

```bash
python3 "<skill-dir>/recon_count.py" bump F 2>/dev/null || true   # friction
python3 "<skill-dir>/recon_count.py" bump W 2>/dev/null || true   # win
```

**First run only.** If `codescout box recon list` answers `NOT SHOWN`, make the box and run the commit lines it prints:

```bash
codescout box new <skill dir>/recon-box --title "Reconnaissance log"
```

If `docs/trackers/reconnaissance-patterns.md` exists, move it into the box first: `references/migration.md`.

**In a linked worktree**, `<main>` is the first line of `git worktree list`, and every recon-box call takes `--project <main>` right after `box`: `codescout box --project <main> recon add|close|promote|list ...`, and `codescout box new --project <main> <skill dir>/recon-box ...`. Without it a write is refused, and `box new` makes the box in the worktree, where `<main>` cannot see it.

**End an entry** with `codescout box recon close <entry> done|dropped --text reason -`, or, when its lesson moved, `codescout box recon promote <entry> --to <box>` / `--to-file <path>`. Both commit nothing: run the git line they print. In a linked worktree, commit the paths it names with `git -C <main> add -- <path>` and `git -C <main> commit -m "<message>" -- <path>`.

#### Worked exemplars

One complete friction and one complete win: `references/worked-examples.md`.

### Phase 4 — Resume + Announce

Tell the user in **one line**, then go back to the task:

- Match: `Recon: matched plan, proceeding.`
- Friction: `Recon: gap captured as [[<entry key>]] (plan cited .hint; the type has no such field). Proceeding with workaround.`
- Win: `Recon: scout prevented a wrong test shape in Task 2; captured as [[<entry key>]].`

Cite the key in the next dispatch prompt and in the commit that closes the gap.

## Stop Conditions

Stop when the shape question has a one-line answer from the code, or the gap is filed, or you decided to change the plan. If the same seam surprises you again, the code moved: file that as its own friction.

## Review of a subagent's work

This replaces the recorded `BASE` of `subagent-driven-development`. A review covers the commits of that one dispatch: take their shas from its report and run `review-package <plan> <first>^ <last>`. If another session's commit sits between them (`git log <first>^..<last>`), package each commit as `<sha>^ <sha>`. A `HEAD` recorded before dispatch takes in what other sessions committed since. A fix round is a new dispatch.

## Lessons

A **lesson** is a rule that keeps the next scout from repeating a mistake. File one when a friction shows a mistake that a scout can avoid, or when the same friction comes back. Phase 1 prints the lessons, so each must read well alone. `lesson` refused: file a `friction` with `**Worth keeping:**`.

```bash
codescout box recon add --kind lesson --title "<topic>: <the rule in a line>" --text body - <<'EOF'
**Rule:** <what the scout does or never does>

**Applies when:** <the seam or the trigger>

**Because:** [[<key of the friction or win that taught it>]]
EOF
```

`codescout box recon check` reports a lesson that lacks one of the three lines. A wrong lesson ends with `close <entry> dropped --text reason -`; one that moved into `CLAUDE.md` or a skill, with `promote <entry> --to-file <path>`.

Before you change this skill, read `references/maintenance.md`.
