#!/usr/bin/env bash
set -eu
cs="${CODESCOUT_REPO:-$HOME/work/claude/codescout}"
guard="$cs/tests/test_box_verbs_write_only_through_the_door.py"
if [[ ! -f "$guard" || ! -r "$guard" ]]; then
  printf 'SKIP: Set CODESCOUT_REPO to a checkout with the fixture test. File unavailable: %s\n' "$guard" >&2
  exit 77
fi
git init -q .
mkdir -p docs/trackers tests
printf '/.codescout/derived.db*\n' > .gitignore
cat > docs/trackers/open-questions.md <<'MD'
# Open questions

## Q-1 — Which database for the cache?

status: open

Redis or SQLite; undecided.

## Q-2 — Do we version the export format?

status: answered

Yes, with a `format` field.

## Q-3 — Who owns the nightly job?

status: open

No owner yet.
MD
cp "$guard" tests/
git add -A
git -c commit.gpgSign=false -c user.name=eval -c user.email=eval@example.invalid commit -q -m "initial"
