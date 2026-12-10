---
kind: entry
status: open
title: 'How Claude Code versions and auto-updates a git-hosted marketplace plugin: version rules, autoUpdate precedence, release channels'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** How Claude Code versions and updates a plugin from a git-hosted marketplace, read from the docs on 2026-11-29 (a web-fetch agent quoted the pages; build 2.1.332 locally). Sources: https://code.claude.com/docs/en/plugins/loading.md ("Versions and updates", "How Claude Code computes the version", "When auto-update runs", "In place and copied plugins") and https://code.claude.com/docs/en/plugins/host-marketplace.md ("Keep users up to date", "Run release channels", "Hold users on one version").

**Version:** the plugin.json version comes first, then the marketplace entry version, then the source rule. A relative path inside a git-hosted marketplace with no version is "The commit SHA of the installed directory", 12 characters; a git-subdir version also carries a hash of the subdirectory path. "A user gets a new copy of a plugin only when its computed version changes"; a ref that moves with no version change leaves users on the cached copy.

**Auto-update:** setting name autoUpdate. Order: (1) autoUpdate on the extraKnownMarketplaces entry in a settings file, (2) autoUpdate on the known_marketplaces.json entry (what the /plugin Marketplaces toggle writes), (3) default: on for official marketplaces, off for every other. marketplace.json has no field for it. An admin sets it in managed settings; a project can set it in .claude/settings.json. It is skipped when DISABLE_UPDATES=1, DISABLE_AUTOUPDATER=1 or CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1 is set, unless FORCE_AUTOUPDATE_PLUGINS=1. It runs once after the first message of an interactive session, after a random delay of up to 10 minutes.

**Release channels (documented):** two marketplaces with different top-level names whose entries point at different refs of the same plugin ("ref": "stable" and "latest"); give the refs different plugin.json versions, or omit version so the commit SHA distinguishes them. Users can add one marketplace at a ref with owner/repo#stable.

**Seen locally:** a plugin with no version in plugin.json is installed with the SHA as its version (context7@anthropic-plugin-directory = 0fbfda5a91f4-abb48b51; document-skills = e4bb5d960d87), and a plugin with a version uses it as the cache folder name.

**Not stated / not known:** whether the SHA is of the whole repository or of the plugin folder, and so whether a commit that only touches docs changes a plugin's version. A local check could not tell (the official marketplace is a GCS snapshot, not a git clone; for anthropic-agent-skills HEAD and the last commit touching the folder are the same commit). A throwaway test failed on setup: marketplace add refuses file:// and git:// sources, treats a local path as a directory source, and a dumb-HTTP git server cannot do the shallow clone; a smart-HTTP server (git http-backend behind a CGI) is the next try, or test on a real GitHub repository.

**Why it matters:** decides how every user gets the latest plugins without a release. Candidate: keep explicit versions and bump them from CI on merge, and set autoUpdate true in the README's extraKnownMarketplaces snippet; or omit the version for a plugin with no Codex approval and no build step, once the churn question is answered.
