---
kind: entry
status: open
title: The pre-push guard advises release.sh for a version that is already bumped, which stops with nothing to commit
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: low
status_since: 2026-12-27
---

**Effect:** after an inline bump the parity guard of `scripts/pre-push-guard.sh` says to run `./scripts/release.sh <plugin> <version>`. With the version already in `plugin.json`, `bump-version.sh` stops at `git commit` ("nothing to commit", exit 1; tried in a clone on 2026-12-27).
**Fix:** name `scripts/sync-profiles.sh`, the half of the release that repairs the profiles.
