# Automatic version bump and auto-update for the marketplace (design, draft)

Date: 2026-11-29. Status: draft. Implemented: `scripts/plan-bumps.sh` (read-only), `scripts/bump-version.sh` and `scripts/sync-profiles.sh` (the split of `release.sh`). Not added: the CI workflow.
Facts about Claude Code versions and `autoUpdate`: memory `plugin-versioning-updates`.

**Decision:** keep an explicit `version` in each `plugin.json`, bump it from CI on merge to `main` for the plugins whose folder changed, and turn `autoUpdate` on for users in the README's settings snippet.

**Context:** a user of the GitHub marketplace only receives a plugin when its computed version string changes, and a non-official marketplace does not update by itself. Today the bump is `scripts/release.sh`, run by hand on one workstation. It does two jobs: publish (bump the version files and the README row, `check-versions.sh`, one commit) and local (seed the cache of each profile, repoint install records, Codex sync, parity check). Only the local half needs this machine.

**Alternatives considered:**
- *No `version` anywhere (SHA is the version).* Least ceremony. Rejected for now: the docs do not say whether a docs-only commit changes the SHA, and this repository commits box entries all day; `cs-hint-codex` loses every user's Codex approval on any change of its root; `session-bridge` needs a Rust build per version.
- *Two marketplaces, `stable` and `latest` refs.* The documented channel pattern. Rejected for now: a second way to install (one method per job). Revisit when some users need a frozen track.
- *Everyone adds this repository as a local directory.* Works on one machine only.

**Consequences:**
- now easier: a merge is the release; a user who turned `autoUpdate` on has it after the next session start (random delay up to 10 minutes) and `/reload-plugins`; a plugin changes version only when its own folder changed.
- now harder: a bot commits to `main`; `release.sh` is split in two; the commit types (`feat`, `fix`, `!`) decide the bump, so they must be honest.

**Change scenarios absorbed:** a colleague installing from GitHub gets fixes without asking; a hook-only fix ships on merge; `cs-hint-codex` keeps its approval until its own files change; a docs or box commit ships nothing.

**Revisit when:** a plugin has no Codex approval and no build and the SHA question is answered by a test (then drop its version); or users ask for a frozen track (then add the `stable` marketplace).

**Confidence:** medium. Unverified: the docs' wording that `autoUpdate` sits on the `extraKnownMarketplaces` entry (no example in the docs, not tried here); that the cache is replaced when the version string changes (docs, not measured).

## The split

1. `scripts/bump-version.sh <plugin> <X.Y.Z>` (done): steps 1 to 3 of `release.sh`: the version in `plugin.json`, `.codex-plugin/plugin.json`, `package.json`, the README table row, `check-versions.sh`, one commit `chore: bump <plugin> to <version>`. No profile touched.
2. `release.sh` calls it (done), then runs its local half (cache, records, Codex, parity). Behaviour on a workstation does not change.
3. After a pull of a CI bump, a workstation runs the local half only (`scripts/sync-profiles.sh <plugin> <version>`, done: `release.sh` steps 4 to 6.5).
4. `session-bridge` stays manual: its version carries a binary (`scripts/build.sh`); the planner lists it and CI skips it.

## The rule (scripts/plan-bumps.sh, running)

A plugin needs a bump when a commit since its last `chore: bump <plugin> to <v>` touched a file of its folder other than its version files, and the commit is not `docs`, `test` or `chore`. Major for `type!:` or `BREAKING CHANGE`, minor for `feat`, else patch. Merge commits do not count. Measured on this repository the day it was written: 5 of 11 plugins had pending commits, 6 had none.

## CI job (`.github/workflows/auto-bump.yml`, added 2026-11-30, never run on GitHub yet)

```yaml
name: bump
on:
  push:
    branches: [main]
    paths-ignore: ['docs/**', 'README.md', '**/.claude-plugin/plugin.json', '**/.codex-plugin/plugin.json']
permissions: { contents: write }
concurrency: { group: bump, cancel-in-progress: false }
jobs:
  bump:
    if: github.actor != 'github-actions[bot]'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - run: ./tests/run-all.sh            # the default tier; CS_TEST_ALL needs the codescout binary
      - run: |
          scripts/plan-bumps.sh --json | jq -r '.[] | select(.commits>0 and .plugin!="session-bridge") | "\(.plugin) \(.next|split(" ")[0])"' |
          while read -r plugin version; do scripts/bump-version.sh "$plugin" "$version"; done
          git push
```

Loop guard: the bump commit changes only version files and the README, all in `paths-ignore`, and the actor test skips the bot. Branch protection on `main` must let the bot push, or the job opens a pull request instead (a decision for the owner).

## Open

- The published branch is `main` (`origin/HEAD`). Resolved 2026-11-30: the local branch `master` (no upstream, 188 commits ahead of local `main`) was fast-forwarded into `main` and deleted; this checkout is on `main`, which tracks `origin/main`. Nothing is pushed yet: `origin/main` is still the buddy 0.12.2 bump (2026-11-25) and local `main` is 494 commits ahead, so a user of the GitHub marketplace has none of the work since. A push (the owner's call) delivers all of it, and `release.sh`'s final `git push` now has an upstream.
- Whether the bot or a person signs the bump commit (`release.sh` writes a Co-Authored-By line today).
- Windows hooks: the bump runs on Linux only; `cross-platform-hooks.yml` stays the cross-OS gate.
