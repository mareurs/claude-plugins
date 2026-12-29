---
box: codescout
collection: transcripts
lifetime: stream
singleton: false
summary: what past agent sessions answered, the traps of counting them, and scripts of this repository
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

What the transcripts of past sessions answered, and how a count can go wrong. The skill `codescout-companion:transcripts-miner` says how to use and extend them.

## Scripts

The skill's own scripts (`session`, `grep`, `calls`, `records`, `errors`, `cost`, `skills`) and `tx`, the reader, run from the folder of the skill. This box holds only scripts that this repository adds: `scripts/<verb>.py` with `scripts/tests/test_<verb>.py`. The first line of the docstring is the question it answers. A script imports `tx`, so run it with `PYTHONPATH=<skill dir>/scripts codescout box codescout/transcripts <verb>`.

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
