---
lifetime: ledger
summary: verified facts about a platform this repository builds on, each with its check; never ends
candidate_min: 5
commit: new-entries
entry_kinds:
- fact
- question
- lesson
- decision
fields:
  topics:
    type: list
  source:
    type: scalar
hot_cap: 12
initial_status: open
key_style: dated
stale_after: 60d
statuses:
  open: open
  blocked: blocked
  done: terminal
  promoted: terminal
  dropped: terminal
  superseded: terminal
---

# Knowledge

What this repository has verified about one platform or tool it builds on. One entry per fact. It never ends.

## Rules

- A `fact` says how it was checked: the file and line read, the command run and its output, or the version it holds for. A statement that no check backs is a `question`.
- A fact depends on a build. Name the build or version in the entry. When a newer build changes it, file the new fact with `codescout box supersede <old> --title T --text body -`.
- A `question` names the check that would settle it. When the check is run, close the question and file the fact.
- Set `source` to the doc, binary, type file or session that holds the evidence, and give the entry at least one topic.
- A `lesson` that held up goes to a memory topic, a convention or a skill: close its entry `promoted`.

## How an entry ends

- `done`: nothing is worth keeping.
- `promoted`: the content went to a memory, a skill or a file. The entry names it in a `**Promoted to:**` line.
- `dropped`: nobody will act on it. The entry says why in one line.
- `superseded`: a newer entry replaces it.
- `blocked`: it waits on something named in the entry.

## Entry template

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>
