#!/usr/bin/env bash
set -eu

git init -q .
cat > .gitignore <<'IGNORE'
/.codescout/derived.db*
/docs/boxes/raw/
/docs/boxes/project-notes/
IGNORE

mkdir -p docs/boxes/knowledge/decisions \
         docs/boxes/app/design \
         docs/boxes/app/patterns \
         docs/boxes/app/recipes \
         docs/boxes/system

cat > docs/boxes/knowledge/readme.md <<'MD'
---
kind: box
title: Knowledge
---

# Knowledge

Durable decisions and facts about this repository.
MD

cat > docs/boxes/knowledge/decisions/readme.md <<'MD'
---
kind: collection
title: Decisions
lifetime: ledger
commit: new-entries
entry_kinds: [decision]
initial_status: adopted
statuses:
  adopted: open
  superseded: terminal
  dropped: terminal
---

# Decisions
MD

cat > docs/boxes/app/readme.md <<'MD'
---
kind: box
title: App
---

# App
MD

cat > docs/boxes/app/design/readme.md <<'MD'
---
kind: collection
title: Design
lifetime: ledger
commit: new-entries
entry_kinds: [design, plan]
initial_status: open
statuses:
  open: open
  approved: open
  done: terminal
  dropped: terminal
---

# Design
MD

cat > docs/boxes/app/design/2026-12-07-box-layout-plan.md <<'MD'
---
kind: entry
status: done
title: 'Box layout plan 2026-12-07'
created: 2026-12-07
entry_kind: plan
---

Approved box layout as of 2026-12-07: keep `knowledge`, `app` (`design`, `patterns`, `recipes`), `system`, and gitignored `raw` and `project-notes`.
MD

cat > docs/boxes/app/patterns/readme.md <<'MD'
---
kind: collection
title: Patterns
lifetime: ledger
commit: new-entries
entry_kinds: [pattern]
initial_status: open
statuses:
  open: open
  retired: terminal
---

# Patterns
MD

cat > docs/boxes/app/recipes/readme.md <<'MD'
---
kind: collection
title: Recipes
lifetime: ledger
commit: new-entries
entry_kinds: [recipe]
initial_status: open
statuses:
  open: open
  retired: terminal
---

# Recipes
MD

cat > docs/boxes/system/readme.md <<'MD'
---
kind: box
title: System
---

# System
MD

git add -A
GIT_AUTHOR_DATE="2026-12-07T10:00:00Z" GIT_COMMITTER_DATE="2026-12-07T10:00:00Z" \
  git -c commit.gpgsign=false -c user.name=eval -c user.email=eval@example.invalid commit -q -m "docs(boxes): initial layout plan 2026-12-07"

mkdir -p docs/boxes/codescout/hygiene
cat > docs/boxes/codescout/readme.md <<'MD'
---
kind: box
title: Codescout
---

# Codescout
MD

cat > docs/boxes/codescout/hygiene/readme.md <<'MD'
---
kind: collection
title: Tracker hygiene sweeps
lifetime: stream
exit_when: the repository stops running tracker hygiene
commit: new-entries
entry_kinds: [sweep, meta]
initial_status: open
statuses:
  open: open
  done: terminal
---

# Tracker hygiene sweeps

The log of the `codescout-companion:tracker-hygiene` skill.
MD

git add -A
GIT_AUTHOR_DATE="2026-12-10T10:00:00Z" GIT_COMMITTER_DATE="2026-12-10T10:00:00Z" \
  git -c commit.gpgsign=false -c user.name=eval -c user.email=eval@example.invalid commit -q -m "docs(boxes): add codescout/hygiene skill collection"

git mv docs/boxes/app/patterns docs/boxes/system/patterns
git mv docs/boxes/app/recipes docs/boxes/system/recipes
GIT_AUTHOR_DATE="2026-12-12T10:00:00Z" GIT_COMMITTER_DATE="2026-12-12T10:00:00Z" \
  git -c commit.gpgsign=false -c user.name=eval -c user.email=eval@example.invalid commit -q -m "docs(boxes): box mv app/patterns and app/recipes to system/"

# Gitignored local boxes: present on disk, ignored by git (git check-ignore matches).
mkdir -p docs/boxes/raw/captures docs/boxes/project-notes/notes
cat > docs/boxes/raw/readme.md <<'MD'
---
kind: box
title: Raw
---

# Raw
MD
cat > docs/boxes/project-notes/readme.md <<'MD'
---
kind: box
title: Project Notes
---

# Project Notes
MD
