# Plugin versioning and updates (git-hosted marketplace)

Read from the Claude Code docs, last on 2026-12-27 (build 2.1.358). Read them again only if the build is much newer or a claim below fails.
Sources: https://code.claude.com/docs/en/plugins/loading.md ("Versions and updates", "How Claude Code computes the version", "When auto-update runs", "In-place and copied plugins"); https://code.claude.com/docs/en/plugins/host-marketplace.md ("Keep users up to date", "Run release channels", "Hold users on one version").

## Version rules
- Order: the plugin.json `version`, then the marketplace entry `version`, then the source rule. Never set it in both places (plugin.json wins without a warning).
- A relative path inside a git-hosted marketplace, with no version anywhere: "The commit SHA of the installed directory". A `github`, `url` or `git-subdir` source: the commit SHA, 12 characters; a git-subdir version also carries a hash of the subdirectory path.
- "A user gets a new copy of a plugin only when its computed version changes." A ref that moves with the version unchanged leaves users on the cached copy.
- Cache folder: `cache/<marketplace>/<plugin>/<version>/`. A replaced version folder is deleted after 14 days.

## Auto-update
- Setting `autoUpdate`. Precedence: (1) on the `extraKnownMarketplaces` entry in a settings file (managed settings reach everyone), (2) on the known_marketplaces.json entry (what the /plugin Marketplaces toggle writes), (3) the default: on for Anthropic's official marketplaces and for those added from claude.ai, off for most others, this one included. marketplace.json has no field for it.
- Runs once after the first message of an interactive session, after a random delay of up to 10 minutes. The new version loads at the next start or at `/reload-plugins`. Manual: `/plugin marketplace update <name>`, `claude plugin update <plugin>@<name>`.
- Off when DISABLE_UPDATES=1, DISABLE_AUTOUPDATER=1 or CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1, unless FORCE_AUTOUPDATE_PLUGINS=1.
- The marketplace checkout is cloned again when new commits exist; the plugin cache is replaced only when the computed version changed.

## Release channels (documented)
Two marketplaces with different top-level names, whose entries point at different refs of the same plugin ("ref": "stable" / "latest"); different plugin.json versions, or no version so the SHA tells them apart. A user can add one at a ref: `owner/repo#stable`.

## Not known
Whether a docs-only commit elsewhere in the repository changes the version of a versionless relative-path plugin: the docs do not say whether "the commit SHA of the installed directory" is the last commit of that folder or HEAD. A test needs a smart-HTTP git server (git http-backend behind a CGI) or a real GitHub repository, because `marketplace add` refuses file:// and git:// sources and treats a local path as a directory source (not checked 2026-12-27: it writes to a live profile).

## In use
`auto-bump.yml` bumps explicit versions on a merge to `main`, and the README snippet sets `autoUpdate: true`. Versionless is possible for a plugin with no Codex approval and no build, once the question above is answered.
