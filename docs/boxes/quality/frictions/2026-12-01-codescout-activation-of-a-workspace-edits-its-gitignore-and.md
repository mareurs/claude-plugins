---
kind: entry
status: inbox
title: codescout activation of a workspace edits its .gitignore and adds .codescout/, so git status of a repository an agent works in shows changes the agent did not make
created: 2026-12-01
entry_kind: friction
log:
- '2026-12-01 inbox created codescout:anonymous'
status_since: 2026-12-01
---

Seen in the bench kit run of 2026-12-01 (entry bench-kit-fixture-tasks-f1-to-f7 of the codemode box). Each run edits its own copy of a small git repository and passes workspace: "<copy>" to codescout. The first codescout call in that directory activates the project there, and the activation changes the repository: it adds about 8 lines to .gitignore (shown as a modified tracked file by git status) and creates an untracked .codescout/ directory.

What it cost: in the Code Mode runs (arms d and g, 56 runs) several agents spotted the change in git status and spent a sentence or a call on it ("I did not write it, I left it alone"); one run reverted the .gitignore change by hand (F2 g h3); the diff metric of the bench counted the 8 lines as part of the agent's change until the metric was limited to src/ and tests/. A review task that asks the agent to read the git diff would show the activation lines as part of the change under review.

Not measured: whether the change also happens in a repository the user opens on purpose (it is expected there). The question is whether a read-only or a first call to a path the user did not choose needs to touch .gitignore at all, or whether the ignore lines can live in .git/info/exclude, which git status does not show.
