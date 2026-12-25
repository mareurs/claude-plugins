---
kind: entry
status: done
title: 'Claude Code Kat profile: authenticated smoke run'
closed: 2026-12-25
created: 2026-11-24
entry_kind: residual
log:
- '2026-11-24 open created codescout:9b880af2-23db-4b95-9e16-ebb0c6f8d466'
- '2026-11-30 edited:title codescout:anonymous'
- '2026-12-25 open -> done codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-25
---

**What is open:** Claude Code Kat authentication was unavailable and was not retried. This workstation has a single Codex profile at `~/.codex`.

**Done when:** one authenticated Claude Code smoke run under `~/.claude-kat`, using Kat's own identity.

**From:** the same issue.

**Promoted from:** [[2026-11-24-identity-the-kat-profile-authenticated-smoke-run-was-never]]

## Closed

2026-12-25, on the NVIDIA laptop: `~/.claude-kat` holds its own account (its account id differs from the ids of the other profiles) and 1222 transcripts of the last 30 days; the newest read holds 703 assistant records on Claude Code 2.1.355 and 2.1.357. Daily authenticated use covers the smoke run.
