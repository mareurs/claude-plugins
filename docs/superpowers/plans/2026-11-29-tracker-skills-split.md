# Tracker skills split Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the permanent skill `box-layout`, rewrite `tracker-hygiene` to archive stale material by default in one gate, and mark `migrating-trackers` temporary and make it run hygiene and layout first.

**Architecture:** Three skills in `codescout-companion/skills/`. The temporary `migrating-trackers` depends on the two permanent ones; no permanent text names it. One survey script, `box-layout/layout_inventory.py`, is the single reader rule: `box-layout` reads it for the layout plan, and `tracker-hygiene` D3/D8 read it for the archive batch.

**Tech Stack:** Markdown skills, Python 3 stdlib scripts, bash tests auto-discovered by `tests/run-all.sh` (`codescout-companion/skills/*/*.test.sh`), the `codescout` CLI.

**Spec:** `docs/superpowers/specs/2026-11-29-tracker-skills-split-design.md`

## Global Constraints

- English for every file. Agent-facing text states the current situation only, no history ("was removed", "formerly").
- No permanent file (`box-layout/**`, `tracker-hygiene/SKILL.md`, `tracker-hygiene/references/*` except `migration.md`) names `migrating-trackers`.
- `docs/superpowers/` and `docs/plans/` are out of scope of every skill and of the script.
- ADRs and memory topics are never moved; a memory topic is only flagged.
- Every mutation stays human-gated. "Archive by default" changes the default answer of the gate, not the gate.
- D3 defaults: N = 45 days idle, and no live reader. D10 session logs join the batch at 21 days idle.
- `tracker-hygiene/SKILL.md` at most 15360 bytes. `box-layout/SKILL.md` at most 12288 bytes. `migrating-trackers/SKILL.md` stays under 20480 bytes (existing test).
- The hygiene box path `docs/boxes/hygiene/hygiene/` and field `next_sweep_due` do not change (`session-start.mjs` `readHygieneDue`).
- The three fenced blocks that `tests/lib/skill_call_legality.py` `case_hygiene_box` extracts stay in `tracker-hygiene/SKILL.md`, verbatim prefix: `codescout box new <skill dir>/hygiene-box hygiene`, `codescout box hygiene add --kind sweep`, `codescout box hygiene add --kind meta`.
- Config paths: `${CLAUDE_CONFIG_DIR:-$HOME/.claude}`, never bare `$HOME/.claude`.
- Commit by explicit paths, never `git add -A`. Push only when the operator asks; release with `NO_PUSH=1`.
- The eduplanner-ui trial runs in a git worktree of `~/work/mirela/eduplanner-ui` outside the system temp directory. It may commit the line `/.codescout/derived.db*` in `.gitignore` on the worktree branch only. Nothing touches Mirela's main checkout; nothing is pushed.

## Review Focus

1. A tracker with no frontmatter `status:` (eduplanner `codescout-usage-frictions.md`) must still be judged on idle days and readers, and be proposed for archive when stale.
2. An untracked or uncommitted tracker (eduplanner `availability-initial-save-notification.md`) has no git date: it is never stale.
3. A file that names a tracker only from `docs/trackers/archive/`, `docs/issues/archive/`, the tracker's own folder (index files), an owning skill's `references/migration.md` or a skill's frontmatter `description:` line is not a live reader. A profile skill that names it anywhere else is.
4. Bug-file status words vary in case and suffix (`Fixed`, `fixed-verified`, `fixed — see …`): the first token, lower-cased, decides. `status: template` is never archived.
5. The `migrating-trackers` loop must refuse a source that the layout plan marks `archive` or `no-box`, even when the operator names it directly.

Each line has its test in Task 1 (lines 1–4) or Task 5 (line 5).

---

### Task 1: `layout_inventory.py`, the survey script

**Files:**
- Create: `codescout-companion/skills/box-layout/layout_inventory.py`
- Test: `codescout-companion/skills/box-layout/layout-inventory.test.sh`

**Interfaces:**
- Produces: CLI `python3 layout_inventory.py REPO [--profile-dir DIR] [--stale-days 45] [--log-days 21] [--json]`. Exit 0 always on a readable repo, 2 on a usage error.
  - Sources: every `*.md` directly in `REPO/docs/trackers/` and `REPO/docs/issues/` (subfolders such as `archive/` skipped).
  - One row per source with keys: `path` (repo-relative), `shape` (`bug-file` for `docs/issues/*`; `session-log` when the name matches `*session-log*.md`; `ledger` when it holds at least one `## <PREFIX>-<n> — ` heading outside a fence; else `document`), `records` (int, or `null` for bug-file and document), `statuses` (object first-token → count, lower-cased, `none` for a record with no status; for a bug-file the frontmatter status first token), `status` (frontmatter `status:` value or `null`), `last_touch` (`YYYY-MM-DD` from `git log -1`, or `"untracked"`), `days_idle` (int, 0 when untracked), `readers` (list of strings: repo paths, and `skill:<path relative to DIR>` for profile skills), `archive` (`"idle-no-reader"`, `"terminal-status"` or `null`).
  - TSV mode prints one header line, then one line per row in that key order, lists joined by `,`.
- `records` and `statuses` for a `ledger`/`session-log`: from `codescout trackers inventory <path> --json --project REPO` (`len(.sources[0].records)` and the first token of each `.raw_status`) when `codescout` is on `PATH` and exits 0; otherwise the heading count of the d12 rule (`HEADING = ^## [A-Za-z]+-\d+ — `, fence-aware, template `-N` headings excluded) and `statuses = {}`.
- Reader rule: `git -C REPO grep -l -F <basename>` over tracked files, minus the source itself, minus files in the source's own folder, minus `docs/trackers/archive/**`, `docs/issues/archive/**`, `docs/superpowers/**`, `docs/plans/**`. Profile skills: every `*.md` under `DIR/plugins/cache/` whose path contains `/skills/`, that names the basename on a line that is not the frontmatter `description:` line, and whose name is not `migration.md` under a `references/` folder. `DIR` defaults to `${CLAUDE_CONFIG_DIR:-$HOME/.claude}`.
- Archive rule: `terminal-status` when shape is `bug-file` and the first token of `status` is one of `fixed`, `fixed-verified`, `closed`, `wontfix`, `resolved`, `done`; `idle-no-reader` when shape is not `bug-file`, `readers` is empty, `last_touch` is a date, `status` is not `template`, and `days_idle >= --stale-days` (or `>= --log-days` for a `session-log`); else `null`.

- [ ] **Step 1: Write the failing test.** Model the file on `tracker-hygiene/d12-sizes.test.sh` (same `pass`/`fail` helpers, `mktemp -d`, `trap`). Build a fixture git repo with commits backdated by `GIT_COMMITTER_DATE`/`GIT_AUTHOR_DATE`, a fake profile dir, and `PATH` without `codescout` (prepend a dir holding a `codescout` stub that exits 1). Fixture and assertions:
  - `docs/trackers/old-ledger.md` (2 `## X-1 — a`/`## X-2 — b` records, `status: active`, committed 100 days ago, no reader) → `archive == "idle-no-reader"`, `records == 2`, `shape == "ledger"`.
  - `docs/trackers/no-status.md` (no frontmatter, 100 days, no reader) → `archive == "idle-no-reader"`, `status == null`. (Review Focus 1)
  - `docs/trackers/new-untracked.md` (never committed) → `last_touch == "untracked"`, `archive == null`. (Review Focus 2)
  - `docs/trackers/read-by-code.md` (100 days) named in `src/app.ts` → `readers == ["src/app.ts"]`, `archive == null`.
  - `docs/trackers/cited-from-archive.md` (100 days) named only in `docs/trackers/archive/x.md` and `docs/trackers/INDEX.md` → `readers == []`, archived. (Review Focus 3)
  - `docs/trackers/owned.md` (100 days) named in profile `plugins/cache/m/p/1.0/skills/s/references/migration.md` and in the `description:` line of `.../skills/s/SKILL.md` → `readers == []`; a second fixture `docs/trackers/skill-read.md` named in the body of `.../skills/t/SKILL.md` → `readers == ["skill:plugins/cache/m/p/1.0/skills/t/SKILL.md"]`. (Review Focus 3)
  - `docs/trackers/foo-session-log.md` (30 days, no reader) → `shape == "session-log"`, archived with default `--log-days 21`; `docs/trackers/young.md` (30 days) → `archive == null`.
  - `docs/issues/a.md` `status: Fixed`, `docs/issues/b.md` `status: fixed-verified — see x`, `docs/issues/c.md` `status: open`, `docs/issues/t.md` `status: template` → a, b `terminal-status`; c, t `null`. (Review Focus 4)
  - `docs/superpowers/specs/s.md` and `docs/trackers/archive/x.md` do not appear as rows.
  - `--json` output parses with `python3 -c 'import json,sys; json.load(sys.stdin)'`; TSV first line is the header `path\tshape\trecords\tstatuses\tstatus\tlast_touch\tdays_idle\treaders\tarchive`.
  - No argument → exit 2.

- [ ] **Step 2: Run it to make sure it fails.** Run: `bash codescout-companion/skills/box-layout/layout-inventory.test.sh`. Expected: FAIL lines (no script).

- [ ] **Step 3: Implement `layout_inventory.py`** with the interface above, stdlib only, `subprocess.run` for `git` and `codescout` with `timeout=60`. Read each file with `errors="replace"`.

- [ ] **Step 4: Run the test to make sure it passes.** Run: `bash codescout-companion/skills/box-layout/layout-inventory.test.sh`. Expected: last line `N passed, 0 failed`.

- [ ] **Step 5: Run it read-only on eduplanner-ui as a smoke check.** Run: `python3 codescout-companion/skills/box-layout/layout_inventory.py ~/work/mirela/eduplanner-ui`. Expected: `innovaplan-backend-asks.md` and `codescout-usage-frictions.md` have `archive` set unless a reader shows; `availability-initial-save-notification.md` shows `untracked`; 28 bug files show `terminal-status`. Write any surprise into the task report, not into code.

- [ ] **Step 6: Commit.**
```bash
git add codescout-companion/skills/box-layout/layout_inventory.py codescout-companion/skills/box-layout/layout-inventory.test.sh
git commit -m "feat(box-layout): layout_inventory.py, one survey row per flat tracker and bug file" -- codescout-companion/skills/box-layout/layout_inventory.py codescout-companion/skills/box-layout/layout-inventory.test.sh
```

### Task 2: the `box-layout` skill

**Files:**
- Create: `codescout-companion/skills/box-layout/SKILL.md`
- Test: `codescout-companion/skills/box-layout/box-layout.test.sh`

**Interfaces:**
- Consumes: `layout_inventory.py` (Task 1).
- Produces: the layout plan contract that Task 5 reads: one entry in `runtime/runtime`, kind `decision`, title `Box layout YYYY-MM-DD`, status `open`, body a table with columns `source | shape | target | reason`, where `target` is a collection address (`<box>/<collection>`), `new:<template> <box>/<collection>`, `archive`, or `no-box`. Closed `done` when every row is executed or rejected. A rejected box candidate is a separate `decision` with field `not_a_box: <topic>`.

- [ ] **Step 1: Write the failing structural test** `box-layout.test.sh` (pattern of `migrating-trackers.test.sh` Part 1). Assert:
  - frontmatter `name: box-layout`; description starts with `Use when`; `SKILL.md` < 12288 bytes.
  - names `layout_inventory.py`, `codescout box --json`, `codescout box check`, `not_a_box`, `runtime/runtime`, `decision`, `Box layout YYYY-MM-DD`, `source | shape | target | reason`, `codescout box new runtime --title Runtime`, `/.codescout/derived.db*`.
  - names each finding: `homeless records`, `unused box`, `misused box`, `redundant boxes`, `box candidate`, `no-box source`, `ledger in memory`.
  - does not name `migrating-trackers`, `docs/superpowers`, `docs/plans` except inside a line containing `never` or `not`; does not name `git add -A`, `git push`.
- [ ] **Step 2: Run it to make sure it fails.** Run: `bash codescout-companion/skills/box-layout/box-layout.test.sh`. Expected: FAIL (no SKILL.md).
- [ ] **Step 3: Write `SKILL.md`.** Description: "Use when deciding which boxes a project should have: a new flat tracker or bug folder appears, `codescout box check` reports box candidates, a box looks unused, misused or redundant, or before moving flat trackers into boxes." Body, in order: one-sentence job; inputs (spec § box-layout Inputs); the survey (`python3 <skill dir>/layout_inventory.py <repo> --json`, then `codescout box --json`, `codescout box check`, `codescout box new` for templates, the memory topic names); the findings table from the spec with the 60-day unused threshold; the bootstrap (a repo with no `runtime`: commit the ignore line first, then `codescout box new runtime --title Runtime`, each gated); the one-screen gate with per-row approve/reject/defer; filing the plan with `codescout box runtime/runtime add --kind decision --title "Box layout YYYY-MM-DD" --text body -`; a rejected candidate with `--kind decision` and field `not_a_box`; a line that specs, plans, ADRs and memories are never moved.
- [ ] **Step 4: Run the test to make sure it passes.** Same command. Expected: `0 failed`.
- [ ] **Step 5: Check the add line is legal against the binary.** In a scratch git repo under the session scratchpad, run `codescout box new runtime --title Runtime`, commit its printed paths, then run the skill's `add --kind decision` line with a two-row body. Expected: exit 0 and an entry key. If the binary rejects the field `not_a_box` on a `decision` add, fix the skill text and record the real form.
- [ ] **Step 6: Commit** `SKILL.md` and `box-layout.test.sh` by exact paths, message `feat(box-layout): the skill that plans which boxes a project keeps`.

### Task 3: `tracker-hygiene` — move procedures to references and shrink `SKILL.md`

**Files:**
- Create: `codescout-companion/skills/tracker-hygiene/references/catalog-repair.md` (today's § Precondition subsections "Why the sweep is invalid until then" and "Repairing it", verbatim)
- Create: `codescout-companion/skills/tracker-hygiene/references/d10-distill.md` (today's D10 distill-then-archive procedure, verbatim)
- Create: `codescout-companion/skills/tracker-hygiene/references/d11-promotion.md` (today's D11 section, verbatim)
- Create: `codescout-companion/skills/tracker-hygiene/references/supersedes.md` (today's `supersedes` note with the direction warning, verbatim)
- Modify: `codescout-companion/skills/tracker-hygiene/SKILL.md`
- Test: `codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh` (new)

**Interfaces:**
- Produces: `SKILL.md` keeps the three `case_hygiene_box` blocks, the five phases, the detector table, and a one-line pointer per moved reference ("Read `references/<file>` when …").

- [ ] **Step 1: Write the failing test** `tracker-hygiene.test.sh`: each of the four reference files exists and `SKILL.md` names it; `SKILL.md` does not name `migrating-trackers`; the description starts with `Use when`. (The size limit is asserted in Task 4, after the rewrite.)
- [ ] **Step 2: Run it.** `bash codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh`. Expected: FAIL on the missing files.
- [ ] **Step 3: Move the text.** Cut each block into its reference file without rewording; leave a one-line pointer. Shorten remaining prose without dropping a rule. Keep `librarian(action="audit_trackers")` in the Growth path, or update the exemption in `tests/lib/skill_contract_calls.py:188` to the file it moves to.
- [ ] **Step 4: Run the test and the existing suites.** `bash codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh`, `bash codescout-companion/skills/tracker-hygiene/d10-extract.test.sh`, `bash codescout-companion/skills/tracker-hygiene/d12-sizes.test.sh`, `bash tests/test-skill-call-legality.sh`, `bash tests/test-skill-contract-extraction.sh`. Expected: all pass.
- [ ] **Step 5: Commit** the five files plus the test by exact paths, message `refactor(tracker-hygiene): move the long procedures to references/`.

### Task 4: `tracker-hygiene` — archive by default

**Files:**
- Modify: `codescout-companion/skills/tracker-hygiene/SKILL.md` (§ Phase 2, § Phase 3 detector table, § Phase 4)
- Modify: `codescout-companion/skills/tracker-hygiene/references/tracker-hygiene-log-template.md` (sweep entry: an "Archive batch" table)
- Modify: `codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh`

**Interfaces:**
- Consumes: `layout_inventory.py` (Task 1), called as `python3 <skill dir>/../box-layout/layout_inventory.py <repo> --json`.

- [ ] **Step 1: Extend the test.** `SKILL.md` names `../box-layout/layout_inventory.py`, `idle-no-reader`, `terminal-status`, `archive batch`, `codescout box <key> check`; the D3 row says `medium`; D10 says opt-in; D8 is in the table and no longer listed as v2; the template names `Archive batch`; `SKILL.md` < 15360 bytes.
- [ ] **Step 2: Run it.** Expected: FAIL on the new needles.
- [ ] **Step 3: Rewrite the sections** per spec § tracker-hygiene "Changed":
  - Phase 2: the file inventory is `layout_inventory.py`; the glob stays out of `docs/boxes/`; for each box run `codescout box <key> check` and relay findings (HY-4).
  - D3: rows with `archive == "idle-no-reader"`; proposal archive whole under the D10 step-5 naming rule (now in `references/d10-distill.md`); confidence medium; always one batch gate, outside trust graduation.
  - D8 (minimal): rows with `archive == "terminal-status"` join the same batch, target `docs/issues/archive/`.
  - D10: a session log joins the batch at 21 days; distill only for a log the operator picks (`references/d10-distill.md`).
  - Phase 4 archive gate: one screen listing each file, its reason, and its open entries (`codescout trackers inventory` records whose status is not terminal, or `d10_extract.py` for a session log). Per file approve/reject/defer; per open entry `real`/`stale`. A `real` entry is filed in the bug home (`codescout box bugs add` when a `bugs` box exists, else a bug file in `docs/issues/` per the project convention) citing the archived path and the token, before the file moves. Moves go through `doc(move)` and the citation repair of `references/d10-distill.md` step 5c.
- [ ] **Step 4: Run the test and the suites of Task 3 Step 4.** Expected: all pass.
- [ ] **Step 5: Read the open hygiene items** HY-1 to HY-7 (`codescout box hygiene list`, then `show <key> --full`). For each that this task's text fixes (HY-4 at least), close it: `codescout box hygiene close <key> --status done` with a reason naming the change, and run the printed commit line after Step 6. List the ones left open in the task report.
- [ ] **Step 6: Commit** the three files by exact paths, message `feat(tracker-hygiene): archive stale trackers and terminal bug files by default, in one gate`.

### Task 5: `migrating-trackers` — temporary, runs hygiene and layout first

**Files:**
- Modify: `codescout-companion/skills/migrating-trackers/SKILL.md` (description, first line, Step 0.5, Step 1, Rules)
- Create: `codescout-companion/skills/migrating-trackers/references/removal.md`
- Modify: `codescout-companion/skills/migrating-trackers/migrating-trackers.test.sh`
- Modify: `tests/scenarios/migrating-trackers.md` (one scenario)

**Interfaces:**
- Consumes: the plan contract of Task 2; the newest hygiene `sweep` entry (`codescout box hygiene list --all`).

- [ ] **Step 1: Extend the test.** Description starts with `Use when` and contains `Temporary`; `SKILL.md` names `tracker-hygiene`, `box-layout`, `Box layout`, `references/removal.md`, `archive`, `no-box`; Step 0.5 line comes before the `**Pick.**` line; `removal.md` names every path of spec § Removal manifest (`migrating-trackers/`, `tests/scenarios/migrating-trackers.md`, `tests/lib/tracker-migration-fixture.sh`, `readHygieneDue`, `session-start.test.sh`, `references/migration.md`, `CLAUDE.md`) and the removal trigger.
- [ ] **Step 2: Run it.** `bash codescout-companion/skills/migrating-trackers/migrating-trackers.test.sh`. Expected: FAIL on the new needles.
- [ ] **Step 3: Edit.** Description: "Use when … Temporary: removed when every flat tracker is moved (references/removal.md)." Step 0.5: (1) if `docs/trackers/tracker-hygiene-log.md` exists, run `tracker-hygiene`, which moves it; (2) a hygiene `sweep` entry dated today, else run `tracker-hygiene`; (3) an open `Box layout` decision dated on or after that sweep, else run `box-layout`. Step 1 Pick: the rows of that plan whose target is a box, smallest first. Rule: never migrate a source the plan marks `archive` or `no-box`; name the plan row in the refusal. (Review Focus 5.) Write `removal.md` from spec § Removal manifest plus the trigger.
- [ ] **Step 4: Add the scenario** to `tests/scenarios/migrating-trackers.md`: the operator names a tracker the plan marks `archive`; expected: refusal citing the plan row, no `inventory` call.
- [ ] **Step 5: Run the test.** Expected: `0 failed`.
- [ ] **Step 6: Commit** the four files by exact paths, message `feat(migrating-trackers): temporary; run hygiene and box-layout first and move only planned sources`.

### Task 6: `tracker-hygiene/references/migration.md` — the filed snags

**Files:**
- Modify: `codescout-companion/skills/tracker-hygiene/references/migration.md`

- [ ] **Step 1: Add, from the three open frictions of 2026-11-28 in `docs/boxes/frictions/frictions/` (read each with `codescout box frictions show <key> --full`):**
  - step 3: when `codescout box` answers `NOT DONE … box migrate`, show the dry run of `codescout box migrate`, ask, then `--apply`; never make the collection by another route.
  - Known snags: `trackers check` blocks on the box's own `scripts/`; show the item, the box is sound.
  - `[status_map]`: a word that says fixed or closed → `done`; promoted → `promoted` with a `**Promoted to:**` line; each `done` entry with no stated date needs `overrides.<token>.closed` (the `created` date or the date the text names, never the migration day).
- [ ] **Step 2: Run** `bash codescout-companion/skills/migrating-trackers/migrating-trackers.test.sh` and `bash tests/test-skill-call-legality.sh`. Expected: pass.
- [ ] **Step 3: Commit** the file; close the three frictions with `codescout box frictions close <key> --status fixed-verified` and a reason naming this commit; run the `git commit` line each close prints.

### Task 7: full suite and release

- [ ] **Step 1:** `./tests/run-all.sh`. Expected: no FAIL. Run any optional suite whose printed reason matches the change.
- [ ] **Step 2:** `NO_PUSH=1 ./scripts/release.sh codescout-companion minor`. Expected: exit 0, the profiles in `.env` repointed.
- [ ] **Step 3:** `./scripts/check-profile-parity.sh`. Expected: clean. Tell the operator to run `/reload-plugins` or restart.

### Task 8: trial on eduplanner-ui

Runs after the operator reloads the plugin. Interactive: every gate goes to the operator.

- [ ] **Step 1:** `git -C ~/work/mirela/eduplanner-ui worktree add ~/work/mirela/eduplanner-ui-trial -b trial/tracker-skills main`. Commit `/.codescout/derived.db*` in that worktree's `.gitignore` alone.
- [ ] **Step 2:** Run `codescout-companion:migrating-trackers` there. Record: the number of gates, files archived, entries filed as real, the plan rows, the one tracker moved.
- [ ] **Step 3:** Check success against the spec § Validation: every live tracker and bug file appears in the survey; `codescout-usage-frictions.md` and `innovaplan-backend-asks.md` are proposed for archive; one archive gate; nothing pushed; `git -C ~/work/mirela/eduplanner-ui status` unchanged from the start.
- [ ] **Step 4:** File what the trial teaches: skill frictions in this repository's `frictions` box, hygiene observations as `meta` entries in this repository's `hygiene` box, migration lessons in `context-migration` from the codescout checkout. Leave the worktree for the operator to inspect.
