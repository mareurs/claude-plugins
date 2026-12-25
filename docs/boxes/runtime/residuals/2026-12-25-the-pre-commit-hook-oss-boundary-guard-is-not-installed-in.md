---
kind: entry
status: open
title: The pre-commit hook (OSS boundary guard) is not installed in the clone on the NVIDIA laptop
created: 2026-12-25
entry_kind: residual
log:
- '2026-12-25 open created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-25
---

**What is open:** `.git/hooks/` holds `pre-push` only (checked 2026-12-25). `scripts/install-hooks.sh` installs both guards.

**Done when:** `./scripts/install-hooks.sh` ran in this clone and `.git/hooks/pre-commit` exists.

**From:** the closed entry [[2026-12-24-run-all-sh-is-red-in-the-main-checkout-10-codex-and]].
