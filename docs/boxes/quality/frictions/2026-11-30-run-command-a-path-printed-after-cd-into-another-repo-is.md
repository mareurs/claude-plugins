---
kind: entry
status: wontfix
title: 'run_command: a path printed after cd into another repo is shown as a link into the session''s project, where the file does not exist'
closed: 2026-12-29
created: 2026-11-30
entry_kind: friction
log:
- '2026-11-30 inbox created codescout:8c541498-0714-4837-82e3-307dbc08b5d7'
- '2026-12-29 inbox -> wontfix codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
status_since: 2026-12-29
---

**What happened:** In a claude-plugins session I ran `cd /home/marius/work/claude/codescout && wc -c docs/trackers/tracker-hygiene-log.md`. The terminal showed the printed path as a clickable `file:///home/marius/work/claude/claude-plugins/docs/trackers/tracker-hygiene-log.md`. That file does not exist; it lives in the codescout checkout (verified: `ls` in claude-plugins fails, `ls` in codescout succeeds).

**What it costs:** The operator clicks or reads a link to a file that is not there, and cannot tell which repository the output came from. The same output also listed four `ls: cannot access 'docs/trackers/...md'` errors for convention files, which looked like missing files of the session's own repository.

**Seen with:** run_command, command with a `cd` into a repository other than the session's project root, output with relative paths.

**Worth keeping:** a command that moves to another repository should print absolute paths, or the output should say its working directory. Until then, use absolute paths in commands that run in another repository.

## Now

2026-12-15, checked from the agent side: `cd <other repo> && ls docs/boxes/quality/frictions/readme.md && wc -c ...` returned the relative path and a correct count, and the answer carried no line naming its working directory (the `[codescout] paths are relative to <root>` line appeared on some calls and not on this one). The link rendering of the terminal is not visible to the agent, so the wrong `file:///` link is not reproduced here. Open until someone sees it in the terminal again. A fix on the codescout side would be to print the working directory when `cd` moved it.

## Closed

No code here makes the link: no hook or mod writes `file://` (grep of `codescout-companion/hooks`, 2026-12-29). The terminal of Claude Code turns a relative path in the output into a link under the session's folder. Seen once, on 2026-11-30. Use absolute paths in a command that runs in another repository.
