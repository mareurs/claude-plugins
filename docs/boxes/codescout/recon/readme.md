---
kind: collection
title: Reconnaissance log
lifetime: stream
commit: new-entries
entry_kinds:
- friction
- win
- residual
- lesson
exit_when: the repository stops using reconnaissance
hot_cap: 12
initial_status: open
key_style: dated
stale_after: 30d
statuses:
  open: open
  done: terminal
  promoted: terminal
  dropped: terminal
template: worklog
---

# Reconnaissance log

The reconnaissance log: plan drift, wins and lessons that scouts of this repository filed. It ends: when every entry is terminal, the stream is archived whole.

## What goes here

- `friction`: something that cost a failed call, a retry or a wrong turn. Say what happened and what you did.
- `win`: a way of working that prevented a worse outcome. Say what would have happened without it.
- `residual`: work that this stream leaves undone.
- `lesson`: one rule that the next scout must follow, written after a friction or a win. The scout reads every open lesson before it scouts (`codescout box recon lessons`). The body holds `**Rule:**`, `**Applies when:**` and `**Because:** [[key]]`. A lesson ends `promoted` (the rule moved into a skill or file, with a `**Promoted to:**` line) or `dropped` (wrong, or the cause is gone). `codescout box recon check` reports a lesson that lacks one of the three lines.

## How an entry ends

- `done`: finished, and nothing is worth keeping.
- `promoted`: the lesson went to a box that lasts, or to a file. The entry names it in a `**Promoted to:**` line.
- `dropped`: nobody will act on it. The entry says why in one line.

A confirmed win stays `open` until it is promoted or dropped.

## Entry template

**What happened:** <one or two lines>

**What I did:** <the recovery, or the way of working>

**Worth keeping:** <the lesson in one line, or "nothing">
