# D13 memory drift

Read this when D13 runs (every sweep): what it reads, the five rules, and the fixes.

**Scope.** The project memory topics that `memory(action="list")` prints, `research/*` included. Private topics (the private store) are out of scope. D13 only proposes: each fix is its own answer in the Phase-4 gate, and confidence is low or medium by design, because a memory's claim is checked by reading, not by a count.

## Reads (all read-only)

1. `workspace(action="status")` returns `memory_staleness`: `stale` (each item has `topic`, `reason`, and `changed_files` and/or `deleted_files`), `fresh`, and `untracked`. A topic's anchors are the repository files it names, hashed when the topic was written or last marked reviewed; the sidecar is `.codescout/memories/<topic>.anchors.toml`. An `untracked` topic has no sidecar, so rule (a) cannot see it; rule (b) still can.
2. `codescout audit-doc-refs --paths '.codescout/memories/**/*.md' --no-emit-tracker --json`. Without `--no-emit-tracker` the command writes `docs/trackers/audit-issues.md`. Read the `findings` with `severity` `high` and `verdict` `missing` or `artifact_missing` (fields `md_file`, `md_line`, `raw_ref`). The list shows the 50 most severe findings; `overflow.by_file` counts every finding per topic file.
3. For each `research/*` topic `<name>`: the last commit, `git log -1 --format=%cs -- .codescout/memories/research/<name>.md`, and the readers, `git grep -lF '<name>' -- . ':(exclude).codescout/memories/research/<name>.md' ':(exclude).codescout/memories/research/<name>.anchors.toml'`.
4. Read a topic (the `memory` tool's `read` action) only when a rule below names it.

## Rules

| Rule | Fires when | Proposal | Confidence |
|---|---|---|---|
| (a) anchor drift | the topic is in `memory_staleness.stale` with `changed_files` | read those files against the topic's claim: `reviewed` when it still holds, else edit | medium |
| (b) dead reference | the topic is in `stale` with `deleted_files`, or audit-doc-refs has a `high` finding in its file | edit the topic: repoint or drop the reference. A path relative to a plugin root (`.claude-plugin/plugin.json`) resolves there, not at the repository root: reject it with that reason | medium |
| (c) idle research | a `research/*` topic (tracked memories only) whose last commit is 45 days old or more and that no other tracked file names | delete, or keep with a reason | low |
| (d) overlap | two topics on one subject (by name or first heading) | flag only: merge by editing one and deleting the other, on the operator's word | low |
| (e) ledger in memory | a topic holds dated, status-bearing items | tell the operator to run the `box-layout` skill; nothing moves in this sweep | low |

## Fixes, one gate answer each

- **reviewed**: the `memory` tool's `reviewed` action on the topic re-hashes its anchors and leaves the text as it is. Its answer names each anchor whose hash had changed (`rehashed_changed`). Give it only after reading those files.
- **edit**: the `memory` tool's `edit` action (one section) or `write` action (the whole topic, which it replaces: read the topic first). A write seeds the anchors again.
- **promote to a box**: name the `box-layout` skill; the sweep does not move the topic.
- **delete**: the `memory` tool's `delete` action. Propose it only for a `research/*` topic, and never as the default answer.

Commit the changed files under `.codescout/memories/` (the topic file and its `.anchors.toml`) by exact name, in the sweep commit.

**Untracked memories.** In a repository whose memories git does not track (it ignores `.codescout/`, so `git ls-files .codescout/memories` prints nothing), rule (c) does not run, because it needs the git history, and a memory fix commits nothing.

**Evidence.** On claude-plugins (24 topics), the status read gave 8 stale, 2 fresh and 14 untracked topics, and audit-doc-refs gave 9 `high` findings in 24 files, 3 of them paths relative to a plugin root that resolve there.
