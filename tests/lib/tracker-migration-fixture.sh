#!/usr/bin/env bash
# Build a throwaway git repository for the migrating-trackers evaluation.
# Usage: tracker-migration-fixture.sh <dir> [--plan <target>]
# Writes only inside <dir>. Refuses a <dir> that exists and is not empty.
# Prints nothing on success.
# --plan <target> (needs the codescout binary on PATH) also makes the runtime and hygiene boxes and
# files, dated today, a hygiene `sweep` entry and an open `Box layout` plan with one row:
# docs/trackers/demo-log.md | ledger | <target> | scenario fixture
# <target> is a plan target: `runtime/runtime` (an existing collection), `archive`, `no-box`, ...
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

dir="${1:-}"
plan_target=""
if [ -z "$dir" ]; then
  echo "usage: $0 <dir> [--plan <target>]" >&2
  exit 2
fi
if [ "${2:-}" = "--plan" ]; then
  plan_target="${3:-}"
  [ -n "$plan_target" ] || { echo "usage: $0 <dir> --plan <target>" >&2; exit 2; }
  command -v codescout >/dev/null 2>&1 || { echo "--plan needs the codescout binary on PATH" >&2; exit 2; }
elif [ -n "${2:-}" ]; then
  echo "usage: $0 <dir> [--plan <target>]" >&2
  exit 2
fi
if [ -e "$dir" ] && { [ ! -d "$dir" ] || [ -n "$(ls -A "$dir")" ]; }; then
  echo "refusing: $dir exists and is not an empty directory" >&2
  exit 2
fi

mkdir -p "$dir/docs/trackers" "$dir/docs/augmentations" "$dir/scripts"
cd "$dir"
# Isolate git from the user's configuration and pin the commit date: the worked mapping's
# override for the row-only record D-3 is this date, and it equals the blame date of D-3's row.
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_DATE="2026-01-12T00:00:00+0000" GIT_COMMITTER_DATE="2026-01-12T00:00:00+0000"
git init -q -b main

cat > docs/trackers/demo-log.md <<'EOF'
---
kind: tracker
title: Demo log
status: active
expects_augmentation: docs/augmentations/docs-trackers-demo-log.yaml
---

# Demo log

A small log of findings, used to try a tracker migration.

## Index

| ID | Status | Title |
|---|---|---|
| D-1 | open | first finding |
| D-2 | fixed-verified | second finding |
| D-3 | open | third finding, row only |

## D-1 — first finding

**Status:** open
**Date:** 2026-01-05

The first finding is related to D-2, which fixed part of it.

## D-2 — second finding

**Status:** fixed-verified
**Date:** 2026-01-09

The second finding was fixed and verified.

### D-2b — follow-up

A note that may or may not be a record of its own.

## Template for new entries

Copy this block, give it the next free ID, and fill in the status.
EOF

cat > docs/augmentations/docs-trackers-demo-log.yaml <<'EOF'
prompt: Summarise the open findings of the demo log.
EOF

cat > scripts/demo-reader.json <<'EOF'
{
  "tracker": "docs/trackers/demo-log.md",
  "note": "a script that reads the demo log"
}
EOF

cat > docs/trackers/foo-session-log.md <<'EOF'
---
kind: tracker
title: Foo session log
status: active
---

# Foo session log

## F-1 — x

**Status:** open

A friction note kept by the reconnaissance skill.
EOF

git add -A
git -c user.name=fixture -c user.email=fixture@example.invalid commit -q -m "fixture: demo trackers"

if [ -n "$plan_target" ]; then
  export GIT_AUTHOR_NAME=fixture GIT_AUTHOR_EMAIL=fixture@example.invalid GIT_COMMITTER_NAME=fixture GIT_COMMITTER_EMAIL=fixture@example.invalid
  today="$(date +%F)"
  # a LIBRARIAN_DB that points elsewhere (the test's Part 2 sets one) makes every `box` call exit 2
  unset LIBRARIAN_DB
  due="$(date -d '+30 days' +%F)"
  printf '/.codescout/derived.db*\n' >> .gitignore
  git add .gitignore && git commit -q -m "fixture: ignore the derived index"
  codescout box new runtime --title Runtime >/dev/null
  codescout box new "$HERE/../../codescout-companion/skills/tracker-hygiene/hygiene-box" codescout/hygiene --title "Tracker hygiene sweeps" >/dev/null
  git add -A && git commit -q -m "fixture: runtime and hygiene boxes"
  codescout box hygiene add --kind sweep --status done --title "Sweep $today" --text body - \
    "{\"fields\":{\"next_sweep_due\":\"$due\"}}" <<< "fixture sweep" >/dev/null
  printf '| source | shape | target | reason |\n|---|---|---|---|\n| docs/trackers/demo-log.md | ledger | %s | scenario fixture |\n' "$plan_target" \
    | codescout box runtime/runtime add --kind decision --title "Box layout $today" \
        --text body - '{"fields":{"topics":["box-layout"]}}' >/dev/null
fi
