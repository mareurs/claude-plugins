# Plugin versioning and updates (git-hosted marketplace)

Read from the Claude Code docs on 2026-11-29; local build 2.1.332. Re-fetch only if the build is much newer or a claim below fails.
Sources: https://code.claude.com/docs/en/plugins/loading.md ("Versions and updates", "How Claude Code computes the version", "When auto-update runs", "In place and copied plugins"); https://code.claude.com/docs/en/plugins/host-marketplace.md ("Keep users up to date", "Run release channels", "Hold users on one version").

## Version rules
- Order: the plugin.json `version`, then the marketplace entry `version`, then the source rule. Never set it in both places (plugin.json wins silently).
- Relative path inside a git-hosted marketplace, no version anywhere: "The commit SHA of the installed directory", 12 characters. A git-subdir source also carries a hash of the subdirectory path.
- "A user gets a new copy of a plugin only when its computed version changes." A ref that moves with the version unchanged leaves users on the cached copy.
- Cache folder: cache/<marketplace>/<plugin>/<version>/. Seen locally: context7@anthropic-plugin-directory = 0fbfda5a91f4-abb48b51, document-skills = e4bb5d960d87 (no version in plugin.json); versioned plugins use their version.

## Auto-update
- Setting `autoUpdate`. Precedence: (1) on the `extraKnownMarketplaces` entry in any settings file (a project's .claude/settings.json works, managed settings reach everyone), (2) on the known_marketplaces.json entry (what the /plugin Marketplaces toggle writes), (3) default: on for official marketplaces, off for all others. marketplace.json has no field for it.
- Runs once after the first message of an interactive session, after a random delay of up to 10 minutes. Manual: `/plugin marketplace update <name>`, `claude plugin update <plugin>@<name>`.
- Skipped when DISABLE_UPDATES=1, DISABLE_AUTOUPDATER=1 or CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1, unless FORCE_AUTOUPDATE_PLUGINS=1.
- The marketplace checkout is re-cloned when new commits exist; the plugin cache is replaced only when the computed version changed.

## Release channels (documented)
Two marketplaces with different top-level names, entries pointing at different refs of the same plugin ("ref": "stable" / "latest"); different plugin.json versions, or no version so the SHA tells them apart. A user can add one at a ref: `owner/repo#stable`.

## Local directory source
The docs say relative-path plugins of a local-path marketplace are read in place (edits show at the next session start or /reload-plugins). Our own measurement differs for skills and commands (they came from the cache copy): see `plugin-load-channels`.

## Not known
Whether the SHA is of the whole repository or of the plugin folder, so whether a docs-only commit changes a plugin's version. The docs do not say. A local check was inconclusive (the official marketplace is a GCS snapshot; in anthropic-agent-skills HEAD and the folder's last commit coincide). `marketplace add` refuses file:// and git:// sources and treats a local path as a directory source, so a throwaway test needs a smart-HTTP git server (git http-backend behind a CGI) or a real GitHub repository.

## Decision pending
Everyone gets the latest without a manual release: keep explicit versions and bump them from CI on merge (needed by cs-hint-codex approvals and the session-bridge Rust build), and set `autoUpdate: true` in the README's extraKnownMarketplaces snippet. Versionless is possible for a plugin with no Codex approval and no build, once the churn question above is answered. Box entry: codemode, "How Claude Code versions and auto-updates a git-hosted marketplace plugin".