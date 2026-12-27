---
kind: entry
status: fixed
title: The pre-push guard advises release.sh for a version that is already bumped, which stops with nothing to commit
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

**Effect:** after an inline bump the parity guard of `scripts/pre-push-guard.sh` says to run `./scripts/release.sh <plugin> <version>`. With the version already in `plugin.json`, `bump-version.sh` stops at `git commit` ("nothing to commit", exit 1; tried in a clone on 2026-12-27).
**Fix:** name `scripts/sync-profiles.sh`, the half of the release that repairs the profiles.

## Closed

Fixed in 718979a9: the parity guard prints `./scripts/sync-profiles.sh <plugin> <version>` with the version of the pushed tip. `tests/test-pre-push-guard.sh` checks the command and that `release.sh` is not named there.
