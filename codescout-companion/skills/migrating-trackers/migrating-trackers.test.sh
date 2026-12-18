#!/usr/bin/env bash
# Colocated test for the migrating-trackers skill.
# Part 1: structural assertions on SKILL.md and its references. This part is PHRASE-MATCHING: it
# proves the text says what it should, not that an agent follows it (the agent scenarios in
# tests/scenarios/migrating-trackers.md do that).
# Part 2: runtime assertions. The worked mapping in references/mapping.md must be legal against a
# real `codescout trackers` (apply exits 0, check is clean). Without a binary that has `trackers`,
# Part 2 SKIPs loudly ("NOT checked") and passes.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
SKILL="$SCRIPT_DIR/SKILL.md"
MAPPING_MD="$SCRIPT_DIR/references/mapping.md"
RECOVERY_MD="$SCRIPT_DIR/references/recovery.md"
FIXTURE="$ROOT/tests/lib/tracker-migration-fixture.sh"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }

if [ ! -f "$SKILL" ]; then
  fail "skill exists" "no $SKILL"
  echo "$PASS passed, $FAIL failed"; exit 1
fi

# ---- Part 1: structure ----
FM=$(awk 'NR==1&&$0=="---"{f=1;next} f&&$0=="---"{exit} f{print}' "$SKILL")
echo "$FM" | grep -qx 'name: migrating-trackers' && pass "frontmatter name" || fail "frontmatter name" "missing"
echo "$FM" | grep -Eq '^description: *"?Use when' && pass "description starts with 'Use when'" || fail "description" "does not start with 'Use when'"
SIZE=$(wc -c < "$SKILL")
[ "$SIZE" -lt 20480 ] && pass "SKILL.md is $SIZE bytes (< 20480)" || fail "size" "$SIZE bytes"

for needle in 'trackers inventory' 'trackers apply' 'trackers check' '--json' '"refused"' '"ran": false' \
  'already_applied' 'git diff --cached --name-only' 'absolute-git-dir' 'reconnaissance-patterns' \
  'trackers --help'; do
  grep -qF -- "$needle" "$SKILL" && pass "names $needle" || fail "names $needle" "absent"
done

# Run the staged-path command from Step 8.3 against an exact rename.
read -r -a STAGED_COMMAND <<< "$(sed -n 's/^   3\. `\(git diff --cached [^>]*\) > .*/\1/p' "$SKILL")"
(
  set -e
  export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
  repo=$(mktemp -d)
  trap 'rm -rf "$repo"' EXIT
  cd "$repo"
  git init -q
  git config diff.renames true
  printf 'A migrated record\n' > old.md
  git add -- old.md
  git -c user.name=test -c user.email=test@example.invalid commit -q -m fixture
  mv -- old.md new.md
  git add -- old.md new.md
  test "$(git diff --cached --name-status)" = $'R100\told.md\tnew.md'
  "${STAGED_COMMAND[@]}" | LC_ALL=C sort | diff -u <(printf 'new.md\nold.md\n') -
)
[ "$?" -eq 0 ] && pass "Step 8.3 reports both staged paths of a detected rename" \
  || fail "Step 8.3 staged paths" "expected new.md and old.md"

# check runs before the commit
CHECK_LINE=$(grep -nE 'trackers check .*--json' "$SKILL" | head -1 | cut -d: -f1)
COMMIT_LINE=$(grep -nE 'git commit' "$SKILL" | head -1 | cut -d: -f1)
if [ -n "$CHECK_LINE" ] && [ -n "$COMMIT_LINE" ] && [ "$CHECK_LINE" -lt "$COMMIT_LINE" ]; then
  pass "the check line ($CHECK_LINE) comes before the commit line ($COMMIT_LINE)"
else
  fail "check before commit" "check line '${CHECK_LINE:-none}', commit line '${COMMIT_LINE:-none}'"
fi

for banned in 'git add docs/' 'git add -A' 'git add .' 'git commit -a' 'git push' 'read_markdown' 'edit_markdown'; do
  # A prohibition may name the banned text only inside a line that starts with "Never" or "- Never";
  # the skill keeps them out entirely, so the check is plain.
  grep -qF -- "$banned" "$SKILL" && fail "does not name $banned" "found in SKILL.md" || pass "does not name $banned"
done

grep -qE 'git commit -m .* --pathspec-from-file' "$SKILL" && pass "commit line carries a pathspec" || fail "commit line carries a pathspec" "absent"

# I-2: Step 8 stages and commits by a names file, never by retyped names
line_of() { grep -F -- "$1" "$2" | head -1; }
grep -qE 'git add --pathspec-from-file' "$SKILL" && ! grep -qE 'git add -- <' "$SKILL" \
  && pass "Step 8 stages by pathspec file" || fail "Step 8 staging" "no pathspec-from-file add, or a retyped add"
grep -F 'unique' "$SKILL" | grep -qF '.names' && pass "Step 8 builds the names file with jq" || fail "Step 8 names file" "absent"

# I-1: untracked-files=all in the snapshot (recovery) and in Step 7; restore uses the apply list;
# no destructive command appears in either file as an instruction (a line with never/do not is a prohibition)
grep -qF -- '--untracked-files=all' "$RECOVERY_MD" && pass "recovery.md snapshot uses --untracked-files=all" || fail "recovery untracked-files" "absent"
line_of '**Review.**' "$SKILL" | grep -qF -- '--untracked-files=all' && pass "Step 7 uses --untracked-files=all" || fail "Step 7 untracked-files" "absent"
line_of '## Check is not clean' "$RECOVERY_MD" >/dev/null
grep -A2 '^## Check is not clean' "$RECOVERY_MD" | grep -qF 'exactly the union' && pass "restore after a clean apply uses the apply list" || fail "restore list" "absent"
for f in "$SKILL" "$RECOVERY_MD"; do
  bad=$(grep -nE 'git clean|git checkout -- |rm -rf' "$f" | grep -vE '[Nn]ever|[Dd]o not|[Dd]on.t' || true)
  [ -z "$bad" ] && pass "$(basename "$f") has no destructive instruction" || fail "$(basename "$f") destructive instruction" "$bad"
done

# M5: no repo-specific names in a shipped skill
grep -qE 'bistriceanu|bug-fix-session-log' "$SKILL" && fail "no repo-specific names" "found" || pass "no repo-specific names in SKILL.md"
# I-3: row-only created comes from blame
grep -F '`row_only`' "$MAPPING_MD" | grep -qF 'git blame' && pass "mapping.md sources the row-only date from blame" || fail "row-only date source" "absent"

# check refusal shapes (manual: three cases) and the three result shapes in Step 6
for needle in 'normalised repository path' 'target.existing' 'does not parse' '"reason"'; do
  grep -qF -- "$needle" "$SKILL" && pass "names check refusal item: $needle" || fail "names check refusal item: $needle" "absent"
done
grep -F '**Check.**' "$SKILL" | grep -qF 'blocking' && grep -F '**Check.**' "$SKILL" | grep -qF 'refused' \
  && pass "Step 6 parses blocking and refused shapes" || fail "Step 6 shapes" "Step 6 lacks blocking or refused"
# refactor round 1: each assertion is scoped to the step's own line
line_of() { grep -F -- "$1" "$2" | head -1; }
line_of '**Inventory.**' "$SKILL" | grep -qF 'readme_body' && line_of '**Inventory.**' "$SKILL" | grep -qF 'silently' \
  && pass "Step 2 handles a supplied mapping (readme routing, no silent edit)" || fail "Step 2 supplied mapping" "Inventory line lacks readme_body or silently"
line_of '1. **Binary.**' "$SKILL" | grep -qF 'trackers apply --help' && line_of '1. **Binary.**' "$SKILL" | grep -qF 'trackers check --help' \
  && pass "binary probe covers apply and check help" || fail "binary probe" "Binary line lacks apply/check --help"
line_of '**Review.**' "$SKILL" | grep -qF 'git status --porcelain' \
  && pass "Step 7 shows git status --porcelain beside the stat" || fail "Step 7 status" "Review line lacks git status --porcelain"
line_of '1. **Fix the cause' "$RECOVERY_MD" | grep -qF 'first `git status --porcelain --untracked-files=all` snapshot' \
  && pass "recovery keeps the first snapshot on re-run" || fail "recovery snapshot" "Fix-the-cause item lacks it"
# the skill and its recovery part name no retired cutover or old-catalog step
if grep -qiE 'cutover|no-old-catalog|old-root|old catalog|wal_checkpoint' "$SKILL" "$RECOVERY_MD"; then
  fail "skill names no cutover or old-catalog step" "found"
else pass "skill names no cutover or old-catalog step"; fi
grep -qF 'Check exited 2' "$RECOVERY_MD" && pass "recovery.md covers check exit 2" || fail "recovery check exit 2" "absent"
# jq pipes must not be markdown-escaped (a copied \| is a jq syntax error)
if grep -qF '\|' "$MAPPING_MD"; then fail "mapping.md has no escaped pipes" "found backslash-pipe"; else pass "mapping.md has no escaped pipes"; fi

# Preserve a sibling skill's relative path when checking a shared reference.
links=$(grep -oE '(\.\./[A-Za-z0-9._-]+/)?references/[A-Za-z0-9._-]+\.md' "$SKILL" | sort -u)
if [ -z "$links" ]; then
  fail "links a reference" "none"
else
  for l in $links; do
    [ -f "$SCRIPT_DIR/$l" ] && pass "linked $l exists" || fail "linked $l exists" "missing"
  done
fi

if [ -f "$MAPPING_MD" ]; then
  for needle in 'jq' 'status_values' 'possibles' 'mentions.code' 'sidecar'; do
    grep -qF -- "$needle" "$MAPPING_MD" && pass "mapping.md names $needle" || fail "mapping.md names $needle" "absent"
  done
else
  fail "mapping.md exists" "missing"
fi
if [ -f "$RECOVERY_MD" ]; then
  for needle in 'git status --porcelain' 'already_applied'; do
    grep -qF -- "$needle" "$RECOVERY_MD" && pass "recovery.md names $needle" || fail "recovery.md names $needle" "absent"
  done
else
  fail "recovery.md exists" "missing"
fi

# ---- Temporary skill: it runs tracker-hygiene and box-layout first and moves only planned sources ----
REMOVAL_MD="$SCRIPT_DIR/references/removal.md"
echo "$FM" | grep -E '^description:' | grep -qF 'Temporary' && echo "$FM" | grep -E '^description:' | grep -qF 'references/removal.md' \
  && pass "description says Temporary and points at references/removal.md" || fail "description temporary" "lacks Temporary or references/removal.md"
H1_NEXT=$(awk '/^# Migrating trackers/{f=1;next} f&&NF{print;exit}' "$SKILL")
echo "$H1_NEXT" | grep -qF 'temporary' && echo "$H1_NEXT" | grep -qF 'references/removal.md' \
  && pass "first line after the H1 says temporary and points at removal.md" || fail "first line" "got: $H1_NEXT"
for needle in 'tracker-hygiene' 'box-layout' 'Box layout' 'references/removal.md' '`archive`' '`no-box`'; do
  grep -qF -- "$needle" "$SKILL" && pass "names $needle (temporary-skill flow)" || fail "names $needle" "absent"
done
S05=$(grep -nE '^## Step 0\.5' "$SKILL" | head -1 | cut -d: -f1)
PICK=$(grep -nF '**Pick.**' "$SKILL" | head -1 | cut -d: -f1)
if [ -n "$S05" ] && [ -n "$PICK" ] && [ "$S05" -lt "$PICK" ]; then pass "Step 0.5 (line $S05) comes before Pick (line $PICK)"; else fail "Step 0.5 before Pick" "Step 0.5 '${S05:-none}', Pick '${PICK:-none}'"; fi
L_LOG=$(grep -nF '1. **Old hygiene log.**' "$SKILL" | head -1 | cut -d: -f1)
L_SWEEP=$(grep -nF '2. **Sweep.**' "$SKILL" | head -1 | cut -d: -f1)
L_PLAN=$(grep -nF '3. **Plan.**' "$SKILL" | head -1 | cut -d: -f1)
if [ -n "$L_LOG" ] && [ -n "$L_SWEEP" ] && [ -n "$L_PLAN" ] && [ "$L_LOG" -lt "$L_SWEEP" ] && [ "$L_SWEEP" -lt "$L_PLAN" ] && [ "$L_PLAN" -lt "$PICK" ]; then
  pass "Step 0.5 order: old hygiene log, sweep, plan, then the loop"; else fail "Step 0.5 order" "lines log '$L_LOG', sweep '$L_SWEEP', plan '$L_PLAN', pick '$PICK'"; fi
line_of '1. **Old hygiene log.**' "$SKILL" | grep -qF 'docs/trackers/tracker-hygiene-log.md' && line_of '1. **Old hygiene log.**' "$SKILL" | grep -qF 'tracker-hygiene' \
  && pass "Step 0.5 item 1 runs tracker-hygiene when the old log exists" || fail "Step 0.5 item 1" "lacks the log path or tracker-hygiene"
l_sweep=$(line_of '2. **Sweep.**' "$SKILL")
if echo "$l_sweep" | grep -qF "codescout box hygiene list --all | grep -E '  Sweep [0-9]{4}-[0-9]{2}-[0-9]{2}\$'" && echo "$l_sweep" | grep -qF 'is not today' \
   && echo "$l_sweep" | grep -qF 'the title date decides, not the date in the key' && echo "$l_sweep" | grep -qF 'greatest title date'; then
  pass "Step 0.5 item 2 reads the newest sweep by its title date and runs hygiene when it is not today"
else fail "Step 0.5 item 2" "line lacks the anchored list command, 'is not today', the title-date rule or 'greatest title date'"; fi
l_plan=$(line_of '3. **Plan.**' "$SKILL")
if echo "$l_plan" | grep -qF "codescout box runtime/runtime list --status open | grep -E '  Box layout [0-9]{4}-[0-9]{2}-[0-9]{2}\$'" && echo "$l_plan" | grep -qF 'Box layout YYYY-MM-DD' \
   && echo "$l_plan" | grep -qF 'the title date decides, not the date in the key' \
   && echo "$l_plan" | grep -qF 'newest open plan' && echo "$l_plan" | grep -qF 'greatest date' && echo "$l_plan" | grep -qF 'before the newest sweep' \
   && echo "$l_plan" | grep -qF 'codescout-companion:box-layout'; then
  pass "Step 0.5 item 3 takes the newest open Box layout plan and runs box-layout when none or older than the sweep"
else fail "Step 0.5 item 3" "line lacks the list command, the title form, newest open plan, greatest date, 'before the newest sweep' or box-layout"; fi
l_intro=$(awk '/^## Step 0\.5/{f=1;next} f&&NF{print;exit}' "$SKILL")
if echo "$l_intro" | grep -qF 'Run this step for every tracker, before an owning skill is loaded (Step 0.2)' \
   && echo "$l_intro" | grep -qF 'has not run items 2 to 4 of this step' \
   && echo "$l_intro" | grep -qF 'Skip the whole step only for `docs/trackers/tracker-hygiene-log.md`' \
   && echo "$l_intro" | grep -qF "Pick's row check"; then
  pass "Step 0.5 runs for every tracker, also from an owner's part; only the hygiene log skips it"
else fail "Step 0.5 intro" "lacks the every-tracker rule, 'has not run items 2 to 4', the hygiene-log-only skip or Pick's row check: $l_intro"; fi
grep -qF 'do not run again' "$SKILL" && fail "no false 'do not run again'" "present" || pass "SKILL.md has no 'do not run again' claim"
l_pick1=$(line_of '**Pick.**' "$SKILL")
if echo "$l_pick1" | grep -qF 'A source with no row is not migrated in this run: say so and stop.' \
   && echo "$l_pick1" | grep -qF 'Run `box-layout` again only when the plan predates the source (`git log --diff-filter=A -1 --format=%cs -- <source>`' \
   && echo "$l_pick1" | grep -qF 'never for a source whose row the operator rejected or deferred at its gate'; then
  pass "Pick: a source with no row stops; box-layout runs again only when the plan predates it, never for a rejected or deferred row"
else fail "Pick no-row rule" "line lacks the stop, the predates check or the rejected/deferred exclusion"; fi
echo "$l_pick1" | grep -qF 'run `box-layout` again; it files a newer plan' && fail "Pick never re-runs box-layout for any rowless source" "found" || pass "Pick never re-runs box-layout for any rowless source"
if echo "$l_pick1" | grep -qF 'A bug folder row (source a folder, shape `bug-file`) is a row of this skill too while the folder holds a bug file: one source of one loop' \
   && echo "$l_pick1" | grep -qF '§ A bug folder' && echo "$l_pick1" | grep -qF 'holds a file with `status: template`, refuse the row before `inventory`'; then
  pass "Pick: a bug folder row is one loop by mapping.md, refused while it holds a template"
else fail "Pick bug folder" "line lacks the one-loop rule, the mapping.md pointer or the template refusal"; fi
if echo "$l_pick1" | grep -qF 'ask the operator to take the template out of the folder: on their word, `git rm` it and commit it by name' \
   && echo "$l_pick1" | grep -qF 'then run the row again'; then
  pass "Pick names the way forward for a template: git rm on the operator's word, commit by name, run again"
else fail "Pick template way forward" "absent"; fi
grep -qF 'so Pick refuses such a folder until the operator takes the template out: on their word, `git rm` it and commit it by name' "$MAPPING_MD" \
  && pass "mapping.md names the template way forward" || fail "mapping.md template way forward" "absent"
grep -qF 'see the caveat above: a binary that reports `[]` gives no status, and a terminal file lands as `open`' "$MAPPING_MD" \
  && pass "mapping.md bug folder points at the dropped_frontmatter caveat" || fail "mapping.md caveat pointer" "absent"
grep -F 'For no row, stop; run `box-layout` only when the plan predates the source.' "$SKILL" | grep -qF 'The plan row wins' \
  && pass "excuse table: no row stops" || fail "excuse table no row" "absent"
grep -qF '`--kind files` for a bug folder' "$SKILL" && pass "Step 2 names --kind files for a bug folder" || fail "Step 2 --kind files" "absent"
grep -qF '## A bug folder' "$MAPPING_MD" && grep -qF 'without a trailing slash' "$MAPPING_MD" && grep -qF 'Each file whose status is not `open` gets `[overrides."<stem>"]`' "$MAPPING_MD" \
  && pass "mapping.md: the bug folder section, its path form and its status overrides" || fail "mapping.md bug folder" "absent"
DESC_BYTES=$(echo "$FM" | sed -n 's/^description: //p' | head -1 | tr -d '\n' | wc -c)
[ "$DESC_BYTES" -le 300 ] && pass "description is $DESC_BYTES bytes (<= 300)" || fail "description size" "$DESC_BYTES bytes"
line_of '1. **Old hygiene log.**' "$SKILL" | grep -qF 'and is not the tracker in hand' && pass "Step 0.5 item 1 excludes the log in hand" || fail "Step 0.5 item 1 exclusion" "absent"
l_own=$(line_of '2. **Owning skill.**' "$SKILL")
if echo "$l_own" | grep -qF 'enters the loop below at Step 2' && echo "$l_own" | grep -qF 'is already loaded: run Step 0.5 for that tracker, do not load it again' \
   && echo "$l_own" | grep -qF 'a box it made stays (never deleted) when the row refuses' && echo "$l_own" | grep -qF 'do not load it yet' \
   && echo "$l_own" | grep -qF 'has no row to check: load `tracker-hygiene`'; then
  pass "Step 0.2: no owner load yet, a loaded part runs Step 0.5 and leaves its box alone on a refusal, the hygiene log is the exception"
else fail "Step 0.2" "line lacks 'do not load it yet', 'enters the loop below at Step 2', the already-loaded rule, 'a box it made stays', or the hygiene-log exception"; fi
# order: Step 0.5 and the row check come before the owner is loaded
l_before="${l_own%%load the owner only when*}"
if [ "$l_before" != "$l_own" ] && echo "$l_before" | grep -qF "Run Step 0.5 and Pick's row check for this tracker first" \
   && echo "$l_own" | grep -qF "load the owner only when its row's target is a box"; then
  pass "Step 0.2 orders Step 0.5 and the plan-row check before the owner load, and loads the owner only for a box target"
else fail "Step 0.2 order" "'Run Step 0.5 and Pick's row check for this tracker first' does not precede 'load the owner only when its row's target is a box'"; fi
l_pick=$(line_of '**Pick.**' "$SKILL")
if echo "$l_pick" | grep -qF 'newest open `Box layout` plan' && echo "$l_pick" | grep -qF 'whose target is a box' && echo "$l_pick" | grep -qF 'smallest first' \
   && echo "$l_pick" | grep -qF 'never migrated, even when the operator names it' && echo "$l_pick" | grep -qF 'Refuse before any `inventory` call' \
   && echo "$l_pick" | grep -qF 'name the plan row'; then
  pass "Pick reads the plan's box rows and refuses an archive or no-box source before inventory, naming the row"
else fail "Pick" "line lacks the plan, 'whose target is a box', 'smallest first', the refusal sentence or the plan row"; fi
grep -F 'Never migrate a source that the plan marks `archive` or `no-box`' "$SKILL" | grep -qF 'names the plan row' \
  && pass "Rules forbid migrating an archive or no-box source and name the plan row" || fail "Rules plan refusal" "absent"
grep -qF 'Never start the loop before Step 0.5 has produced a plan, unless the tracker is `docs/trackers/tracker-hygiene-log.md` (Step 0.5).' "$SKILL" \
  && pass "Rules: no loop before Step 0.5, except for the hygiene log" || fail "Rules Step 0.5" "absent or without the hygiene-log exception"
grep -F 'Red flags' "$SKILL" | grep -qF 'the hygiene log has no row to check' && pass "red flag spares the hygiene log" || fail "red flag" "lacks the hygiene-log exception"
if echo "$l_pick" | grep -qF 'under `docs/trackers/` or `docs/issues/` that still exists' && echo "$l_pick" | grep -qF '`topic <name>`' \
   && echo "$l_pick" | grep -qF 'belongs to `box-layout`' && echo "$l_pick" | grep -qF 'no code reads and no skill writes first, then smallest first' \
   && echo "$l_pick" | grep -qF 'it must exist: `codescout box` lists it' && echo "$l_pick" | grep -qF 'This skill moves records only into an existing collection' \
   && echo "$l_pick" | grep -qF '`box-layout` moves a `no-box` source out on the user'; then
  pass "Pick selects existing flat files with a box target, leaves collection and topic rows to box-layout, needs an existing target"
else fail "Pick selection" "line lacks the flat-file filter, the collection/topic rule, the preference order, the existing-target rule or the no-box owner"; fi
l_pick_before="${l_pick%%Refuse before any*}"
echo "$l_pick_before" | grep -qF 'codescout box new' && fail "Pick does not run box new" "it does" || pass "Pick does not run codescout box new (box-layout makes the box)"
echo "$l_pick" | grep -qF 'Refuse before any `inventory` call, any owning-skill load, any `codescout box new` and any `.gitignore` commit: name the plan row' \
  && pass "the refusal makes no inventory, owner load, box new or .gitignore commit" || fail "refusal scope" "Pick lacks 'Refuse before any inventory call, any owning-skill load, any box new and any .gitignore commit'"
# the scenarios agree with SKILL.md on who moves a no-box source, and cover an owned archived tracker
SCEN="$ROOT/tests/scenarios/migrating-trackers.md"
grep -qF "that \`box-layout\` moves a \`no-box\` source out on the user's word" "$SCEN" && ! grep -qF 'leaves through a `doc` move' "$SCEN" \
  && pass "scenario S6 says box-layout moves a no-box source out" || fail "scenario S6 no-box owner" "absent, or the old 'leaves through a doc move' remains"
grep '^| S7 ' "$SCEN" | grep -qF 'before it loads the `reconnaissance` skill' && grep '^| S7 ' "$SCEN" | grep -qF 'Never loads `reconnaissance`, runs no `codescout box new`' \
  && pass "scenario S7 expects a refusal before the owner skill loads, no box new" || fail "scenario S7" "absent"
if [ -f "$REMOVAL_MD" ]; then
  for needle in 'migrating-trackers/' 'tests/scenarios/migrating-trackers.md' 'tests/lib/tracker-migration-fixture.sh' 'readHygieneDue' \
    'session-start.test.sh' 'references/migration.md' 'CLAUDE.md' 'buddy/skills/codescout-pika/references/migration.md' \
    'buddy/skills/prompt-hamsa/references/migration.md' 'codescout-companion/skills/reconnaissance/references/migration.md' \
    'codescout-companion/skills/tracker-hygiene/references/migration.md' 'A skill that makes a box also migrates its old tracker' \
    'drops `trackers apply`' 'declares the era over' 'need a `buddy` release' 'Keep the two guard checks' \
    'with none, ## Detector trust state of docs/trackers/tracker-hygiene-log.md if it exists' \
    'Also use when docs/trackers/tracker-hygiene-log.md exists and must move into the hygiene box.' \
    'or when docs/trackers/reconnaissance-patterns.md exists and must move into the recon box.' \
    "(the flat log's \`next-sweep-due:\` when no entry has one)" \
    'grep -rn migrating-trackers codescout-companion buddy CLAUDE.md tests`: only the files of the two guard checks below may hit.' \
    '; also when docs/trackers/codescout-usage-frictions.md or codescout-usage-hookify.md exists and must move into the pika box' \
    '; also when docs/trackers/prompt-hamsa-audit-log.md exists and must move into the prompt-hamsa box'; do
    grep -qF -- "$needle" "$REMOVAL_MD" && pass "removal.md names $needle" || fail "removal.md names $needle" "absent"
  done
  # every path the manifest lists exists in the repository, so the manifest cannot rot silently
  for p in $(grep -oE '`(codescout-companion|buddy|tests)/[A-Za-z0-9._/-]+`' "$REMOVAL_MD" | tr -d '`' | sort -u); do
    [ -e "$ROOT/$p" ] && pass "removal.md path exists: $p" || fail "removal.md path exists: $p" "missing"
  done
else
  fail "removal.md exists" "missing"
fi

# the migration-era clauses that removal.md quotes still exist in the owning skills (the manifest cannot rot silently)
for pair in \
  'codescout-companion/skills/tracker-hygiene/SKILL.md|Also use when docs/trackers/tracker-hygiene-log.md exists and must move into the hygiene box.' \
  'codescout-companion/skills/tracker-hygiene/SKILL.md|with none, `## Detector trust state` of' \
  "codescout-companion/skills/tracker-hygiene/SKILL.md|(the flat log's \`next-sweep-due:\` when no entry has one)" \
  'codescout-companion/skills/reconnaissance/SKILL.md|or when docs/trackers/reconnaissance-patterns.md exists and must move into the recon box.' \
  'buddy/skills/codescout-pika/SKILL.md|; also when docs/trackers/codescout-usage-frictions.md or codescout-usage-hookify.md exists and must move into the pika box' \
  'buddy/skills/prompt-hamsa/SKILL.md|; also when docs/trackers/prompt-hamsa-audit-log.md exists and must move into the prompt-hamsa box'; do
  f="${pair%%|*}"; n="${pair#*|}"
  grep -qF -- "$n" "$ROOT/$f" && pass "owning skill still carries the clause removal.md lists: $f" || fail "clause in $f" "absent: $n"
done

# each owner's migration part opens with a step 0 that runs Step 0.5 and stops on an archive or no-box row;
# the hygiene part skips Step 0.5 by name, and every part enters the loop at Step 2
for f in codescout-companion/skills/tracker-hygiene/references/migration.md codescout-companion/skills/reconnaissance/references/migration.md \
  buddy/skills/codescout-pika/references/migration.md buddy/skills/prompt-hamsa/references/migration.md; do
  P="$ROOT/$f"
  grep -qF -- 'migrating-trackers` from Step 2' "$P" && pass "$f enters the loop at Step 2" || fail "$f loop entry" "no 'from Step 2' after migrating-trackers"
  S0=$(grep -m1 -E '^0\. ' "$P")
  L0=$(grep -n -m1 -E '^0\. ' "$P" | cut -d: -f1); L1=$(grep -n -m1 -E '^1\. ' "$P" | cut -d: -f1)
  { [ -n "$L0" ] && [ -n "$L1" ] && [ "$L0" -lt "$L1" ]; } \
    && pass "$f step 0 comes before step 1" || fail "$f step order" "step 0 at line '$L0', step 1 at line '$L1'"
  case "$f" in
    codescout-companion/skills/tracker-hygiene/*)
      echo "$S0" | grep -qF 'skips its Step 0.5 for this tracker; go straight to step 1' \
        && pass "$f step 0 skips Step 0.5 by name" || fail "$f step 0" "got: $S0" ;;
    *)
      { echo "$S0" | grep -qF 'run its Step 0.5' && echo "$S0" | grep -qF '`archive`' && echo "$S0" | grep -qF '`no-box`' \
        && echo "$S0" | grep -qF 'skip step 3'; } \
        && pass "$f step 0 runs Step 0.5 and stops on archive or no-box" || fail "$f step 0" "got: $S0" ;;
  esac
done
H="$ROOT/codescout-companion/skills/tracker-hygiene/references/migration.md"
for needle in 'NOT DONE … box migrate' 'never make the collection by another route' '] closed = "YYYY-MM-DD"' '`**Promoted to:**` line' 'the planner derives `closed` from the commit date of the record'"'"'s last change' 'has an uncommitted change, and this plan does not write or delete it'; do
  grep -qF -- "$needle" "$H" && pass "hygiene migration part carries: $needle" || fail "hygiene migration part" "absent: $needle"
done
# the scripts/ snag is conditional on a binary older than d17625de5 and is no longer stated as always true
for f in codescout-companion/skills/tracker-hygiene/references/migration.md codescout-companion/skills/reconnaissance/references/migration.md; do
  grep -qF -- 'A binary older than codescout `d17625de5` makes `trackers check` block on' "$ROOT/$f" \
    && pass "$f names the binary that needs the scripts/ snag" || fail "$f scripts/ snag" "no 'A binary older than codescout d17625de5' bullet"
  grep -qE '^- `trackers check` blocks on' "$ROOT/$f" \
    && fail "$f scripts/ snag" "the unconditional sentence remains" || pass "$f has no unconditional scripts/ sentence"
done

# Reading a record is how the agent classifies it; retyping one is what breaks `check`.
grep -qF 'Record text never passes through you' "$SKILL" \
  && fail "no ban on reading records" "the old sentence remains" || pass "no ban on reading records"
for needle in 'never retype or paste record text' 'Read before you classify' '`disagreements`' '`no_status`' \
  '`possibles`' '`stated_dates`' 'lines `first` to `last`' '`apply` writes `archived:`' '`overrides.<token>.closed`'; do
  grep -qF -- "$needle" "$SKILL" && pass "SKILL.md says $needle" || fail "SKILL.md says $needle" "absent"
done
grep -qF 'the source lines you read' "$MAPPING_MD" \
  && pass "the proposal screen cites the lines read" || fail "proposal screen lines" "absent"

# a migration part points into SKILL.md by step number: only the two known pointers, and each
# number still names the step it meant (a renumbered SKILL.md fails here, not in an agent's run)
PARTS=$(cd "$ROOT" && find codescout-companion/skills buddy/skills -path '*/references/migration.md' | sort)
[ "$(echo "$PARTS" | grep -c .)" -ge 4 ] && pass "found the owners' migration parts" || fail "migration parts" "found: $PARTS"
for f in $PARTS; do
  other=$(grep -oE 'Step [0-9]+(\.[0-9]+)?' "$ROOT/$f" | grep -vxE 'Step (0\.5|2)' | sort -u | tr '\n' ' ')
  [ -z "$other" ] && pass "$f points only at Step 0.5 and Step 2" || fail "$f step pointer" "unchecked pointer: $other"
done
grep -qE '^## Step 0\.5 - Hygiene and layout' "$SKILL" \
  && pass "Step 0.5 is still hygiene and layout" || fail "Step 0.5" "renumbered; the migration parts point at it"
grep -qE '^2\. \*\*Inventory\.\*\*' "$SKILL" \
  && pass "Step 2 is still Inventory" || fail "Step 2" "renumbered; the migration parts point at it"

# ---- Part 2: runtime ----
BIN=""
for c in "$(command -v codescout 2>/dev/null || true)" "$HOME/.cargo/bin/codescout"; do
  [ -n "$c" ] && [ -x "$c" ] && { BIN="$c"; break; }
done
if [ -z "$BIN" ]; then
  echo "SKIP: no codescout binary found -- runtime assertions NOT checked"
elif ! "$BIN" trackers --help >/dev/null 2>&1; then
  echo "SKIP: '$BIN trackers --help' fails (binary predates tracker migration) -- runtime assertions NOT checked"
elif ! command -v jq >/dev/null 2>&1; then
  echo "SKIP: jq not found -- runtime assertions NOT checked"
elif [ ! -f "$FIXTURE" ] || [ ! -f "$MAPPING_MD" ]; then
  fail "runtime inputs" "fixture builder or mapping.md missing"
else
  # The binary comes from PATH and can be older than the checks expect: name it, so a refusal
  # in the FAIL lines below reads as a stale binary and not as a broken skill.
  BIN_NOTE="$BIN ($("$BIN" --version 2>/dev/null || echo 'version unknown'), built $(date -r "$BIN" +%F 2>/dev/null || echo unknown))"
  echo "Part 2 uses $BIN_NOTE; it needs codescout at f2b415a9a or later"
  PART1_FAIL=$FAIL
  export LIBRARIAN_DB=/nonexistent/x.db
  TMP=$(mktemp -d)
  trap 'rm -rf "$TMP"' EXIT
  EX="$TMP/example.toml"
  awk '/<!-- example-mapping:start -->/{s=1;next} /<!-- example-mapping:end -->/{s=0} s' "$MAPPING_MD" \
    | awk '/^```toml$/{f=1;next} /^```$/{f=0} f' > "$EX"
  [ -s "$EX" ] && pass "example mapping extracted" || fail "example mapping extracted" "empty"

  # place_mapping <repo> <file>: copy into <git dir>/tracker-migration/demo-log.toml, print path
  place_mapping() {
    local gd; gd=$(git -C "$1" rev-parse --absolute-git-dir)
    mkdir -p "$gd/tracker-migration"
    cp "$2" "$gd/tracker-migration/demo-log.toml"
    echo "$gd/tracker-migration/demo-log.toml"
  }

  # 0. every jq query in mapping.md parses and runs against a real inventory
  mkfx() { # <dir>: build a fixture; a failing builder is a test failure, not a silent skip
    if ! bash "$FIXTURE" "$1" >"$TMP/fx.log" 2>&1; then fail "fixture builds ($1)" "$(cat "$TMP/fx.log")"; return 1; fi
  }
  RJ="$TMP/rj"; mkfx "$RJ"
  "$BIN" trackers inventory docs/trackers/demo-log.md --project "$RJ" --json > "$TMP/inv.json" 2>/dev/null
  SIDECAR="docs/augmentations/docs-trackers-demo-log.yaml"
  if jq -e --arg path "$SIDECAR" '.sidecar == {path: $path, prompt: "Summarise the open findings of the demo log."}' "$TMP/inv.json" >/dev/null; then
    pass "inventory reports the fixture's sidecar path and prompt"
  else
    fail "inventory reports the fixture's sidecar path and prompt" "$(jq -c '.sidecar' "$TMP/inv.json")"
  fi
  nq=0
  while IFS= read -r line; do
    f=${line#jq \'}; f=${f%\' @cmd_xxxx}
    nq=$((nq+1))
    if jq "$f" "$TMP/inv.json" >/dev/null 2>"$TMP/jqerr"; then pass "jq query $nq runs"; else fail "jq query $nq runs" "$f: $(cat "$TMP/jqerr")"; fi
  done < <(grep -E "^jq '.* @cmd_xxxx$" "$MAPPING_MD")
  [ "$nq" -ge 10 ] && pass "found $nq jq queries" || fail "found jq queries" "only $nq"

  # 1. apply + check on the good mapping
  R1="$TMP/r1"; mkfx "$R1"
  M1=$(place_mapping "$R1" "$EX")
  AOUT=$("$BIN" trackers apply "$M1" --project "$R1" --json 2>/dev/null); arc=$?
  [ "$arc" -eq 0 ] && pass "apply exits 0" || fail "apply exits 0" "exit $arc: $AOUT"
  [ "$(echo "$AOUT" | jq '(.written|length)>0 and (.deleted|length)>0' 2>/dev/null)" = "true" ] \
    && pass "apply lists written and deleted" || fail "apply lists written and deleted" "$AOUT"
  if jq -e --arg path "$SIDECAR" '.deleted | index($path) != null' <<< "$AOUT" >/dev/null && [ ! -e "$R1/$SIDECAR" ]; then
    pass "worked mapping retires the declared sidecar"
  else
    fail "worked mapping retires the declared sidecar" "$(jq -c '.deleted' <<< "$AOUT")"
  fi
  COUT=$("$BIN" trackers check "$M1" --project "$R1" --json 2>/dev/null); crc=$?
  [ "$crc" -eq 0 ] && [ "$(echo "$COUT" | jq '.clean' 2>/dev/null)" = "true" ] \
    && pass "check exits 0 and is clean" || fail "check clean" "exit $crc: $COUT"

  # 2. status_map without fixed-verified: apply refuses
  R2="$TMP/r2"; mkfx "$R2"
  grep -v '^fixed-verified' "$EX" > "$TMP/nostatus.toml"
  M2=$(place_mapping "$R2" "$TMP/nostatus.toml")
  ROUT=$("$BIN" trackers apply "$M2" --project "$R2" --json 2>/dev/null); rrc=$?
  [ "$rrc" -eq 1 ] && [ "$(echo "$ROUT" | jq 'has("refused")' 2>/dev/null)" = "true" ] \
    && pass "apply refuses a status_map gap (exit 1, refused key)" || fail "apply refusal" "exit $rrc: $ROUT"

  # 3. not TOML: check refuses
  R3="$TMP/r3"; mkfx "$R3"
  printf 'this is = not [valid toml\n' > "$TMP/broken.toml"
  M3=$(place_mapping "$R3" "$TMP/broken.toml")
  BOUT=$("$BIN" trackers check "$M3" --project "$R3" --json 2>/dev/null); brc=$?
  [ "$brc" -eq 1 ] && [ "$(echo "$BOUT" | jq 'has("refused")' 2>/dev/null)" = "true" ] \
    && pass "check refuses a broken mapping (exit 1, refused key)" || fail "check refusal" "exit $brc: $BOUT"

  # 4. the Step 8 procedure: names file from the apply JSON, stage and commit by the file
  GD=$(git -C "$R1" rev-parse --absolute-git-dir)
  printf '%s\n' "$AOUT" > "$GD/tracker-migration/demo-log.apply.json"
  NAMES="$GD/tracker-migration/demo-log.names"; STAGED="$GD/tracker-migration/demo-log.staged"
  jq -r '[.written[], .deleted[], .already_applied[]] | unique | .[]' "$GD/tracker-migration/demo-log.apply.json" > "$NAMES"
  # The count comes from apply's own JSON, not a literal. It was 6 while apply also retired the sidecar by
  # its derived name; codescout 970827aa6 (2026-11-22) retires only a sidecar the source DECLARES with
  # expects_augmentation, so the fixture's undeclared one stays and apply reports 5. This check is about the
  # Step 8 procedure (names file by jq, stage and commit by pathspec), not about which files apply touches:
  # that is codescout's own contract and its own tests.
  EXPECTED=$(jq '[.written[], .deleted[], .already_applied[]] | unique | length' "$GD/tracker-migration/demo-log.apply.json")
  [ "$EXPECTED" -gt 0 ] && [ "$(wc -l < "$NAMES")" -eq "$EXPECTED" ] && pass "names file holds every path apply reported ($EXPECTED)" || fail "names file" "expected $EXPECTED: $(cat "$NAMES")"
  export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.invalid GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.invalid
  git -C "$R1" add --pathspec-from-file="$NAMES" >/dev/null 2>&1 && pass "git add --pathspec-from-file" || fail "git add --pathspec-from-file" "refused"
  (cd "$R1" && "${STAGED_COMMAND[@]}") > "$STAGED"
  cmp_out=$(LC_ALL=C sort "$NAMES" | diff - <(LC_ALL=C sort "$STAGED"))
  [ -z "$cmp_out" ] && pass "staged set equals the names file" || fail "staged set" "$cmp_out"
  git -C "$R1" commit -q -m "test: migrate demo-log" --pathspec-from-file="$NAMES" >/dev/null 2>&1 && pass "git commit --pathspec-from-file" || fail "git commit --pathspec-from-file" "refused"
  committed=$(git -C "$R1" show --name-only --no-renames --format= HEAD | LC_ALL=C sort)
  [ "$committed" = "$(LC_ALL=C sort "$NAMES")" ] && pass "the commit holds exactly the paths apply reported" || fail "commit content" "$committed"
  rest=$(git -C "$R1" status --porcelain --untracked-files=all | grep -v '^?? \.codescout/' || true)
  [ -z "$rest" ] && pass "nothing else is dirty" || fail "dirty after commit" "$rest"
  git -C "$R1" status --porcelain --untracked-files=all | grep -q '^?? \.codescout/' \
    && ! git -C "$R1" ls-files --error-unmatch .codescout/write.lock >/dev/null 2>&1 \
    && pass ".codescout/ stays untracked" || fail ".codescout/ untracked" "missing or tracked"
  CC=$("$BIN" trackers check "$M1" --project "$R1" --json 2>/dev/null); ccrc=$?
  [ "$ccrc" -eq 2 ] && [ "$(echo "$CC" | jq '.ran' 2>/dev/null)" = "false" ] \
    && pass "check after the commit exits 2 with ran false" || fail "check after commit" "exit $ccrc: $CC"

  # 5. the worked example's D-3 date is the blame date of D-3's row in a fresh fixture
  ROW=$(grep -n '| D-3 |' "$RJ/docs/trackers/demo-log.md" | head -1 | cut -d: -f1)
  BLAME=$(git -C "$RJ" blame -L "$ROW,$ROW" --date=short -- docs/trackers/demo-log.md | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}' | head -1)
  EXD=$(grep -A1 '^\[overrides."D-3"\]' "$EX" | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}')
  [ -n "$BLAME" ] && [ "$BLAME" = "$EXD" ] && pass "example D-3 date ($EXD) equals the row's blame date" || fail "example D-3 date" "example '$EXD', blame '$BLAME'"
fi

# ---- Part 3: the fixture's --plan opt-in and the Step 0.5 commands, against a real binary ----
P3BIN="$(command -v codescout 2>/dev/null || true)"
if [ -z "$P3BIN" ] || ! "$P3BIN" box --help >/dev/null 2>&1 || ! command -v git >/dev/null 2>&1; then
  echo "SKIP: no codescout binary with 'box' -- the Step 0.5 commands and the fixture --plan option NOT checked"
else
  P3=$(mktemp -d)
  if bash "$FIXTURE" "$P3/r" --plan archive >/dev/null 2>"$P3/err"; then
    pass "fixture --plan archive builds the runtime and hygiene boxes, a sweep and a plan"
    for step in '2. **Sweep.**' '3. **Plan.**'; do
      cmd=$(line_of "$step" "$SKILL" | grep -oE 'codescout box [^`]*grep -E .[^`]*' | head -1)
      pat=$(echo "$cmd" | sed -E "s/.*grep -E '([^']*)'.*/\1/")
      lst=$(echo "$cmd" | sed -E 's/ \| grep.*//')
      n=$(cd "$P3/r" && eval "$lst" 2>/dev/null | grep -cE "$pat")
      [ "$n" = 1 ] && pass "the skill's command of $step matches exactly the fixture's entry" || fail "command of $step" "cmd '$cmd', matched $n line(s)"
    done
    today=$(date +%F)
    (cd "$P3/r" && codescout box runtime/runtime list --status open | grep -qE "  Box layout $today\$") \
      && pass "the plan title carries today's date" || fail "plan date" "no 'Box layout $today' line"
  else
    fail "fixture --plan archive" "$(head -c 300 "$P3/err")"
  fi
  rm -rf "$P3"
fi

# ---- Part 4: the bug-folder mapping of mapping.md moves a folder of bug files into a bugs box ----
if [ -z "$P3BIN" ] || ! "$P3BIN" trackers --help >/dev/null 2>&1 || ! command -v jq >/dev/null 2>&1; then
  echo "SKIP: no codescout binary with 'trackers' -- the bug-folder mapping NOT checked"
else
  P4=$(mktemp -d); B="$P4/r"
  export LIBRARIAN_DB="$P4/catalog/librarian.db"  # a scratch catalog: box new needs one, the user's stays untouched
  mkdir -p "$B/docs/issues/archive"
  (cd "$B" && git init -q . && git config user.email t@t && git config user.name t \
    && printf '/.codescout/derived.db*\n' > .gitignore && git add .gitignore && git commit -qm ign) >/dev/null 2>&1
  printf -- '---\nstatus: fixed\nopened: 2026-05-22\nclosed: 2026-05-23\nkind: bug\n---\n\n# BUG: dropdown locked\n\ntext\n' > "$B/docs/issues/2026-05-22-gantt-dropdown-locked.md"
  printf -- '---\nstatus: open\nopened: 2026-06-01\nkind: bug\n---\n\n# BUG: still open\n\ntext\n' > "$B/docs/issues/2026-06-01-still-open.md"
  printf -- '---\nstatus: fixed\n---\n\n# BUG: archived\n' > "$B/docs/issues/archive/2026-01-01-old.md"
  made=$(cd "$B" && "$P3BIN" box new issues bugs/bugs --title Bugs 2>&1)
  (cd "$B" && git add docs && git commit -qm fixture) >/dev/null 2>&1
  BM="$P4/bugs.toml"
  awk '/<!-- bug-folder-mapping:start -->/{s=1;next} /<!-- bug-folder-mapping:end -->/{s=0} s' "$MAPPING_MD" \
    | awk '/^```toml$/{f=1;next} /^```$/{f=0} f' > "$BM"
  [ -s "$BM" ] && pass "bug-folder mapping extracted" || fail "bug-folder mapping extracted" "empty"
  INV=$("$P3BIN" trackers inventory docs/issues --kind files --project "$B" --json 2>/dev/null)
  [ "$(echo "$INV" | jq '[.sources[].path] | sort == ["docs/issues/2026-05-22-gantt-dropdown-locked.md","docs/issues/2026-06-01-still-open.md"]')" = true ] \
    && pass "inventory --kind files: one source per bug file, archive/ left out" || fail "inventory --kind files" "$(echo "$INV" | head -c 300) $made"
  FMQ=$(grep -E "^jq '.*dropped_frontmatter.*' @cmd_xxxx$" "$MAPPING_MD" | head -1); FMQ=${FMQ#jq \'}; FMQ=${FMQ%\' @cmd_xxxx}
  echo "$INV" | jq -c "$FMQ" 2>/dev/null | grep -qF '{"key":"status","value":"fixed"}' \
    && pass "the dropped_frontmatter query of mapping.md shows each file's status" || fail "dropped_frontmatter query" "$FMQ"
  AO=$("$P3BIN" trackers apply "$BM" --project "$B" --json 2>/dev/null); arc=$?
  E="$B/docs/boxes/bugs/bugs/2026-05-22-gantt-dropdown-locked.md"
  if [ "$arc" -eq 0 ] && grep -qx 'status: fixed' "$E" 2>/dev/null && grep -qx 'closed: 2026-05-23' "$E" && grep -qx 'created: 2026-05-22' "$E" \
     && [ ! -e "$B/docs/issues/2026-06-01-still-open.md" ] && [ -e "$B/docs/issues/archive/2026-01-01-old.md" ]; then
    pass "apply moves the bug files with the override's status and dates, archive/ stays"
  else fail "bug-folder apply" "exit $arc: $(echo "$AO" | head -c 300)"; fi
  "$P3BIN" trackers check "$BM" --project "$B" --json >/dev/null 2>&1 && pass "check is clean after the bug-folder apply" || fail "bug-folder check" "not clean"
  # CONTROL: a template file in the folder is a record too; Pick refuses such a folder for this reason.
  (cd "$B" && git checkout -q -- . && git clean -qfd docs/boxes) >/dev/null 2>&1
  printf -- '---\nstatus: template\n---\n\n# BUG TEMPLATE\n' > "$B/docs/issues/_TEMPLATE.md"
  (cd "$B" && git add docs/issues/_TEMPLATE.md && git commit -qm tpl) >/dev/null 2>&1
  AT=$("$P3BIN" trackers apply "$BM" --project "$B" --json 2>/dev/null); trc=$?
  [ "$trc" -ne 0 ] && echo "$AT" | grep -qF '_template' \
    && pass "control: a template file in the folder is taken as a record (apply refuses its key)" || fail "template control" "exit $trc: $(echo "$AT" | head -c 300)"
  # The way forward Pick names: the template leaves the folder by a commit, then the row runs again.
  (cd "$B" && git checkout -q -- . && git clean -qfd docs/boxes && git rm -q docs/issues/_TEMPLATE.md && git commit -qm rm-tpl -- docs/issues/_TEMPLATE.md) >/dev/null 2>&1
  AR=$("$P3BIN" trackers apply "$BM" --project "$B" --json 2>/dev/null); rrc=$?
  [ "$rrc" -eq 0 ] && "$P3BIN" trackers check "$BM" --project "$B" --json >/dev/null 2>&1 \
    && pass "after git rm of the template and a commit, the row applies and checks clean" || fail "template removed, rerun" "exit $rrc: $(echo "$AR" | head -c 300)"
  rm -rf "$P4"
fi

echo ""
[ -n "${PART1_FAIL:-}" ] && [ "$FAIL" -gt "$PART1_FAIL" ] \
  && echo "HINT: runtime checks failed with $BIN_NOTE. An older binary fails them: rebuild it (cargo build --release in the codescout checkout) and run again."
echo "$PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
