---
kind: entry
status: open
title: The pre-push guard does not stop a push that carries the commits of another session
created: 2026-12-29
entry_kind: residual
log:
- '2026-12-29 open created codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

**What is left:** `scripts/pre-push-guard.sh` checks force pushes, version parity and content without a bump. It does not compare the session of a commit with the session that pushes, so a push from the shared checkout can publish the unfinished work of a peer. Read on 2026-12-29.

**What exists:** `session-bridge/git-hooks/pre-push` does this check, with `prepare-commit-msg` for the session trailer and `install.sh`. Other repositories on the same machine use it.

**Next step:** the operator was asked on 2026-12-29 if the check should be added here, and has not answered. On a yes: call it from `pre-push-guard.sh` as a fourth guard, beside the existing ones, because git runs one `pre-push` file and `scripts/install-hooks.sh` owns it. The trailer hook must be installed too. Add a test with a commit of another session.
