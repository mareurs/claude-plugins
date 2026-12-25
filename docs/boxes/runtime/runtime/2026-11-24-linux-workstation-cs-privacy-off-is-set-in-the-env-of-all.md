---
kind: entry
status: dropped
title: 'Linux workstation: CS_PRIVACY=off is set in the env of all four profiles'' settings.json'
closed: 2026-12-25
created: 2026-11-24
entry_kind: measurement
log:
- '2026-11-24 open created codescout:60191745-8385-42b3-956d-68380922a272'
- '2026-12-25 open -> dropped codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-25
topics:
- machine-linux
---

Set 2026-11-24 in `~/.claude`, `~/.claude-sdd`, `~/.claude-kat` and `~/.claude-stef` (`env.CS_PRIVACY`, value `off`). A session reads it at start, so a running session needs a restart. Effect: `codescout-companion:export-feedback` exports raw text on this machine. The default elsewhere is on (redacted).

Check: `for p in .claude .claude-sdd .claude-kat .claude-stef; do python3 -c "import json,os;print('$p',json.load(open(os.path.expanduser('~/$p/settings.json')))['env'].get('CS_PRIVACY'))"; done` prints `off` four times.

A new profile needs the same line. `scripts/lib-profiles.sh` names the profiles.

## Closed

No code reads `CS_PRIVACY` since a9ffe018: the switch is the file `codescout-companion-privacy-off` in the profile directory (`CLAUDE.md` § codescout-companion). The variable has no effect on any host. On the NVIDIA laptop no profile holds the file (checked 2026-12-25), so an export there is redacted; the desktop was not checked.
