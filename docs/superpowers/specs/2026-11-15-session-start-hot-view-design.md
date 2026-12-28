---
id: dad37f4d10dda787
kind: spec
status: active
title: Session-start hot view — short design
tags:
- codescout-companion
- hooks
- hot-view
topic: collection-hot-path
---

# Session-start hot view — short design

**Status:** approved by the operator on 2026-11-15, with the calls in § My calls as written. Approach picked by the operator on 2026-11-15 (option 1 below).
**Session log:** `docs/trackers/collection-hot-path-session-log.md` (F-1 to F-4, W-1).
**Contract it consumes:** codescout `docs/superpowers/plans/2026-11-15-collection-hot-view.md` § Contract for the hook, on `integration/identity-lifecycle-20261114` at `5d655bfef`.

## Intent

At session start, the agent sees the live entries of each lifecycle collection that need attention: open entries, stale open entries and blocked or deferred entries whose revisit date has passed. This is the hot tier of the ledger memory system (codescout design note `2026-11-15-memory-system-for-ledgers-design-note.md`, operator decision 4: "a session-start hook in the companion plugin, built on a codescout CLI command that renders the view").

## Goals

- Show the `codescout hot-view` output of each collection that declares `hot_cap`, in the `additionalContext` that `codescout-companion/hooks/session-start.mjs` already emits.
- Fail open: any failure adds nothing about that collection and never breaks the rest of the hook.

## Non-goals

- No change to codescout. The command, its output and its exit codes are fixed by the contract.
- No Codex-specific adapter. If Codex runs this hook, it gets the same behaviour.
- No move of the `next-sweep-due` hygiene line (lines 233-242). The lifecycle spec moves it later, as a separate change.
- No migration of trackers (Plan L-E, a separate plan).

## Anti-goals

- A second reader of the collection format that could drift from codescout. The hook reads one key (`hot_cap`) to decide *whether* to ask. Everything it shows comes from the binary.
- A bare zero. When collections were checked and none had hot entries, the hook says which ones were checked (ADR `2026-08-27-negative-results-name-their-scope`, F-4).
- A silent skip of a lifecycle folder (F-3).

## Constraints

- The installed binary today (`codescout 0.15.0`) has no `hot-view` and exits 2 with empty stdout (F-1). The hook must treat this as "not shown", and stays dormant until a release.
- No collection exists yet in any repo (F-2). Tests must use fixtures.
- One process costs about 15 ms to start (W-1). The folder read is not measured.

## Approaches

1. **Every collection whose readme declares `hot_cap`** — picked. The hook finds the readmes itself and asks the binary once per collection. No configuration. The cost is one regex over one frontmatter key.
2. A list of collection keys in the routing config. Explicit, but a new collection stays hidden until someone edits the list.
3. A new codescout command that lists collections. One reader of the format, but it needs a codescout change and a release before the hook can work.

## Design

1. **Discovery.** Resolve the repository root with `git rev-parse --show-toplevel` from `cwd` (in a worktree this is the worktree). For each of `docs/trackers/ledgers`, `docs/trackers/streams` and `docs/trackers/temp`, list the child folders, skip `archive`, and keep a folder whose `readme.md` has a `hot_cap:` key inside its leading YAML frontmatter. The folder name is the key. Sort the keys.
2. **Call.** For each key, run `<CS_BINARY> hot-view <key> --project <root>` synchronously, in text mode, with a timeout.
3. **Classify each result.**
   - Exit 0 with nonempty stdout: a one-line header containing `: 0 of ` is *quiet*. The hook lists its collection key in `quiet (0 hot)`.
   - All other exit-0 results with nonempty stdout are *shown* verbatim. A zero-hot header followed by diagnostics or unclassified entries stays visible.
   - Anything else (exit 2, empty stdout, 101, a timeout, a spawn error): *not shown*. Keep the reason only when stdout starts with `NOT SHOWN — `.
4. **Compose one block**, added to `msg` before the connectivity note:
   - `HOT VIEW (codescout hot-view; this hook shows collections whose readme declares hot_cap, except codescout/* and the ledgers read on request):`
   - each non-quiet view, verbatim;
   - one line `quiet (0 hot): a, b` when any collection was quiet;
   - one line `not shown: c (<reason>)` when any collection failed with a reason, and `not shown: d (hot-view unavailable)` for a failure without one.
   - If no readme declares `hot_cap`, the hook adds no `HOT VIEW` text. No block, no line.

Amended 2026-12-16: a map of the boxes stands before the hot views. It is one line per item of `boxes[]` in `codescout box --json`, `<key>: <summary>`, with the summary cut at 100 characters and at most 16 boxes. It shows also when no readme declares `hot_cap`, and on the same events as the hot view. Collections past the limit of 8 are counted (`not checked: N more collections`), not named: on this machine's codescout checkout the list of their names was 1,069 bytes, and the map of 8 boxes is 838.

Amended 2026-12-17: the hook picks the collections by rank, not by name. It never asks for the box `codescout` (its skills and schedulers keep it), for `knowledge/horizon` (a session reads it on purpose) or for `quality/bugs` (a session opens it when it files or fixes a bug) for `runtime/context-migration` (the log of a finished migration) or for `runtime/work-streams` (status records that nobody keeps up). It asks first for the box `runtime`, then for `quality`, then for the others; inside a box the collection with most hot entries comes first. A scope that two or more views state is written once, in one line before the views, and counts against the 3,000 bytes. Reason: over 2026-12-02 to 2026-12-17, sessions touched 0% to 5% of the entries that the alphabetical pick showed, and worked in the collections it never showed (the probe `2026-12-17-what-do-sessions-do-with-the-entries-the-session-start-hot` and its baseline, in `measures/box-usage` of the codescout repository).

Amended 2026-12-26: the block holds no entry lines and the hook no longer calls `codescout hot-view`. After the map it has two lines: `OPEN ENTRIES (`codescout box <name>` lists one collection): <address> <hot>, …` for the ranked collections with a hot entry (at most 8, then `and N more`), and one instruction: "Before your first change, run `codescout box find "<the thing you change>"`: what is filed about it (a decision, a ruling, a fix that was tried) decides the change. Before you report or pick open work, read the collections above. An entry about something else is not your task." No hot collection: the map alone. Steps 2 to 4 above and the `quiet`, `not shown`, `not checked` and `left out` lines describe the block as it was until then. Amended 2026-12-28: the instruction names `codescout box find --meaning`, because the record often uses other words than the request (8 of 8 runs followed it).

Measured before it shipped (`tests/acceptance/scratch-pointer/hotview.py`; bar in commit f8ad7b2b; 54 runs, 0 invalid, 5.26 USD, sonnet, 6 a cell; a repository with 8 residuals and 6 decisions):

| scenario | list of entries | instruction | map only |
|---|---|---|---|
| a fix against a filed ruling that the list does not show | 4 of 6 | 6 of 6 | |
| the same; the list shows the ruling's whole title | 3 of 6 | 5 of 6 | 3 of 6 |
| "what is still open" | 6 of 6 | 6 of 6 | |
| an errand (median calls, USD a run) | 6 of 6 (2.5, 0.072) | 6 of 6 (3, 0.067) | |

A title in the payload was not followed more than no title. The passes of the list and of the map came from a repository-wide grep that met the entry as a file under `docs/boxes/`; none of the 6 sessions of the first row opened a box. With the instruction 12 of 12 did. Pooled over the first two rows: 7 of 12 against 11 of 12 (not significant at this n). The block is 377 bytes after the map in the fixture; the list was about 1,400 there and about 2,600 in this repository.

Not measured: a line kept for an entry whose revisit date is due or that is suspect (every entry of the fixture was of the same day), the `and N more` suffix, many collections, a rule in an entry's body, other models, Codex. Ruling R3 of the codescout plan `2026-11-15-collection-hot-view.md` (rank, order and cap of the `hot-view` command) is untouched: the command stays, and this hook no longer calls it.

## My calls (correct any of these)

- **When it fires:** on `startup`, `clear` and `compact`, and not on `resume`. A resumed transcript already holds the last view, while a compact or a clear has lost it.
- **Module shape:** the logic lives in a new `codescout-companion/hooks/hot-view.mjs`, which exports one function that returns the block text. `session-start.mjs` imports it. The function takes the root, the binary path and a clock-free input, so a test can call it with a fake binary.
- **Timeout:** 3 s per call, and at most 8 collections per session start. Collections beyond 8 are counted (`not checked: N more collections`), so nothing is hidden silently.
- **Size:** `hot_cap` bounds each view. The hook adds no second cap on the text.
- **Opt-out:** `hot_view: false` in the routing config, the same pattern as `auto_index` and `drift_warnings`.
- **Text mode, not `--json`:** the text is what the agent reads, and the contract defines it. `--json` would need a JavaScript renderer, which is a second renderer.

## Tests (fixtures, fake binary)

- A fake `codescout` script that answers per key: a view, a quiet view, `NOT SHOWN — x` with exit 2, empty stdout with exit 2 (old binary), exit 101, and a sleep past the timeout.
- One collection in each of `ledgers`, `streams` and `temp`, one under `archive/` (must be skipped), and one without `hot_cap` (must not be called).
- No `hot_cap` anywhere: the hook output has no `HOT VIEW` text.
- `source=resume`: no block.
- `hot_view: false`: no block, and the fake binary is never called.
- The rest of the hook output is unchanged in every case.

## Left to the builder

- The exact place of the block in `msg`, as long as it comes before the connectivity note.
- How the test harness points `CS_BINARY` at the fake binary (`session-start.test.sh` already builds a fake `.claude.json` at line 201).
