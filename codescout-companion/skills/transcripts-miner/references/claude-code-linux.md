# Transcript records of Claude Code on Linux

Read this only to change `tx.py`. Measured on 2026-12-25 on one workstation with six profiles, on files changed in the last 5 days (618 files of three profiles) unless a line says otherwise. The format is not documented and changes: measure again before you rely on a field.

## Files

- `<profile>/projects/<project folder>/<session id>.jsonl`: the main conversation.
- `<profile>/projects/<project folder>/<session id>/subagents/agent-<id>.jsonl`: one subagent. Its `sessionId` is the parent's.
- A session moved to another profile leaves a copy: 44 of 964 session file names are in two or more profiles (all files on disk).
- A fork or a resumed session writes earlier turns again into its own file, with the same `uuid`: 18,313 of 234,680 uuids are in two or more files. The copy has the new `sessionId` and `forkedFrom: {sessionId, messageUuid}`, which names the original (all 958 copies found in files of 30 days; a fork of a fork was not seen).
- A prompt that reaches a session is copied into the file of each subagent that runs: a `queued_command` attachment with a new `uuid`, the same time and text, and the origin `unclassified`. 794 of 8,211 prompts of 6 days (2026-12-29); `tx` counts a prompt once by session, time and text.
- A fork subagent repeats the `Agent` call that started it, with the same tool and message ids, a new `uuid` and a result that starts with `Fork started`. The answer is in the parent's file, so `tx` reads main conversations first and skips that placeholder.
- The last line of a live session can be half written.

## Lines

- One JSON object per line. `type` is `assistant`, `user`, `attachment`, `system` or bookkeeping (`mode`, `last-prompt`, `api-request-blob` and others). Bookkeeping has no `uuid`.
- An `api-request-blob` line can repeat whole messages. Do not count from it.
- `assistant`: one line per content block. All lines of one message share `message.id` and repeat the same `usage` (58,739 repeats, 0 with another output value). Model `<synthetic>` is the harness, not a model.
- A transcript does not hold every request. Against the `cost-state` record of 74 sessions, the median session has 0.96 of the output tokens and 0.94 of the cache reads, and about 1% of the uncached input. The cause was not traced.
- `user`: `message.content` is a string or a list of blocks. A `tool_result` block carries `tool_use_id`; its `content` is a string or a list of blocks.
- `origin.kind` is `human` for typed text, also for a queued or an accepted suggestion; others are `task-notification`, `peer` and `coordinator`. Hook text, subagent briefs and most commands of the interface have no `origin` (`/compact`, `/model`, `/mcp`: 41 of 42 records of 3 days), so nothing tells a typed `/compact` from one that a tool sent. A prompt typed while the agent works is no `user` record: it is an `attachment` with `attachment.type` `queued_command`, `attachment.prompt` and `attachment.origin.kind`. (Files of the last 3 days, two profiles; older records may lack it.)

## A failed call

Tested in this order. Counts: all tools, 7 days, six profiles, 63,337 calls.

| Class of `tx` | Shape | Calls |
|---|---|---|
| `tool_error` | `is_error: true` on the block, unless its text starts with `Exit code N` | 187 |
| `refused` | JSON with `"ok": false` or `"success": false`; text, or the `stdout` of JSON, that starts with `NOT DONE` or `NOT SHOWN` (through a pipe the exit code is 0) | 423 |
| `timeout` | JSON with `"timed_out": true`; its `exit_code` is null | 208 |
| `exit` | JSON with `exit_code` other than 0; it can be negative. Claude Code's own Bash: `is_error: true` and text that starts with `Exit code N` (362 of 362 in 3,000 files of 60 days; none in the 7 days counted here, where a hook answers Bash) | 1,148 |

A few MCP servers write `Error: …` as plain text with no flag (5 calls of one server); `tx` does not class these as failures.

## Speed

Measured on 2026-12-29: 7 days are 1.8 GB in 755 files, seven profiles, files in the disk cache, load of the machine 22 to 34.

- To list 24,838 files takes 0.4 s. To read 7 days as bytes takes 0.4 s, and to parse the lines with a tool call 5.5 s. So `_read` tests the raw line first (`uuid`, marker, folder, `contains`) and parses what is left.
- Of this repository: `session` 1 s, `records --kind <plain>` 2 s, `grep` of plain words 4 s, `calls`, `errors` and `cost` 4 to 5 s, `grep` with alternatives and `records` 6 s, `skills` 7 s. At a load above 50 they took up to 15 s.
- Of all projects: tool calls 10 s, messages 5 s, prompts 6 s.
- A test of the folder costs a search per worktree and line: 16 worktrees doubled the time of `grep`. `_folders` keeps only the names that hold no other name.
- To send parsed records between processes costs as much as to parse them (pickle 4.6 s, unpickle 2.7 s), so the reader has one process.
- `files(session=)` goes by the name of the file or a folder above it. 30 of 20,045 subagents lie in the folder of another session and are missed.
