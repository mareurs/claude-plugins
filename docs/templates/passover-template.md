---
id: cedbb7f0919a7444
kind: tracker
status: draft
title: Passover — <thread-name> — <YYYY-MM-DD>
tags:
- passover
topic: <thread-name>
time_scope: dated:<YYYY-MM-DD>
branch: <git-branch>
origin_session_id: <cc-session-id-or-omit>
---

# Passover — <thread-name> — <YYYY-MM-DD>

> **This file is the SKELETON, not a handoff. Its `status:` must stay `draft`.**
> It carries `tags: [passover]` because `tests/test-passover-template.sh` asserts that tag and a
> copy needs it: the session start names each `docs/trackers/passover-*.md` with that tag and
> `status: active`, and an `active` template would show in the discovery query as a live thread.
>
> When you copy this file, set `status: active` in **the copy**.

## State

<One paragraph: where things stand and the status, e.g. "Diagnosis done; fix proposed, NOT implemented.">

## Next actions

1. Read this doc, then **VERIFY** the working state below still holds
   (`git status`, run the suite) BEFORE acting — the handoff may be stale.
2. <concrete next step>
3. <…>

## Working state

- Branch / commit / clean-or-dirty:
- Files changed, uncommitted — each tagged KEEP / DELETE / WIP with intent:
- Processes / servers that must be running:

## Anti-goals

- <dead end already walked; do NOT re-attempt>

## Open threads

<optional — loose ends; carry-forward Status:open items. Delete this section if none.>

## Pointers

- Specs / plans / related trackers:
- Back-link: `.buddy/<origin_session_id>/` and the session transcript
