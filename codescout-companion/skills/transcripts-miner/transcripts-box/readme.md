---
box: codescout
collection: transcripts
lifetime: stream
singleton: false
summary: the scripts that mine past agent sessions, the runs worth keeping and the traps of counting
version: 1
entry_kinds:
- run
- trap
- friction
statuses:
  open: open
  done: terminal
  promoted: terminal
  dropped: terminal
initial_status: open
key_style: dated
exit_when: the repository stops mining transcripts
commit: new-entries
hot_cap: 12
stale_after: 30d
---

# {title}

Scripts that read the transcripts of past sessions, and what they found. The skill `codescout-companion:transcripts-miner` says how to use and extend them.

## Scripts

Every verb takes `--since 7d|24h|2026-12-01` (default `7d`), `--session <start of the id>` and `--all-projects` (default: this repository, all its worktrees). The first output line is the scope that was read.

- The skill owns `scripts/tx.py`, the reader, and replaces it when it has a newer one. Do not edit it here.
- The repository owns every other script. Add yours as `scripts/<verb>.py` with `scripts/tests/test_<verb>.py`; the first line of its docstring is the question it answers.

## What goes here

- `run`: a question, the command that answered it and its numbers, when someone will compare or cite them.
- `trap`: a way that a number came out wrong, and how to count it right.
- `friction`: a cost of the scripts or the skill.

**Privacy.** This box is committed, and a transcript can hold secrets and client text. An entry holds counts and method, never a quote. Raw output and quotes go into the entry's hidden folder, which git ignores: `codescout box codescout/transcripts edit <entry> --attach <file> --hidden`.

## How an entry ends

- `done`: the number is used or out of date.
- `promoted`: it moved into a doc, a box that lasts or the skill. A `**Promoted to:**` line names where.
- `dropped`: nobody will act on it. One line says why.

## Entry template

**Question:** <what someone wanted to know>

**Command:** <the call, with every flag>

**Numbers:** <the counts that answer it>

**Scope:** <the scope line of the output>

**Trap:** <what would have made the number wrong, or "none">
