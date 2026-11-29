---
name: migrating-trackers
description: "Use when a flat tracker file (docs/trackers/<name>.md with many records) should become a lifecycle collection with one file per entry, or when the user asks to migrate, split or convert a tracker, or when codescout trackers inventory, apply or check comes up. Temporary: removed when every flat tracker is moved (references/removal.md)."
---

# Migrating trackers

This skill is temporary: it ends when every flat tracker is moved, and [references/removal.md](references/removal.md) lists what its removal deletes.

`codescout trackers inventory | apply | check` moves one flat tracker into a lifecycle collection. The commands do the move. This skill does the judgment around them: which planned tracker is next, whether it may move at all, the mapping draft, the one screen the user approves, the reading of the JSON, and the commit.

Record text never passes through you. You do not write an entry file, retype a record or paste a record body into a mapping. Folders with no `PREFIX-N` records (folders whose records are table rows with separate evidence files, or that hold non-markdown files) go by the move-out outcomes in Step 0 and the user's word, and still run `check` for its structural items.

One tracker per run of the loop.

## Step 0 - Preconditions (before any other command)

1. **Binary.** Use `codescout` on `PATH`, else the MCP-configured command, else `~/.cargo/bin/codescout`. Run `<bin> trackers --help`, `<bin> trackers apply --help` and `<bin> trackers check --help` (the top-level help text can be stale). A non-zero exit or empty output from any: stop and say "this codescout needs codescout `experiments` at `6ebe4091b` or later (no tracker migration)". Use the same binary for every call below.
2. **Owning skill.** When a skill makes the box for this tracker from a bundled template (`<name>-box`), do not load it yet: its migration part makes the box and commits `.gitignore` before it enters the loop. Run Step 0.5 and Pick's row check for this tracker first, and load the owner only when its row's target is a box (`docs/trackers/tracker-hygiene-log.md` has no row to check: load `tracker-hygiene`). The part holds the mapping, the order and the cutover step, and enters the loop below at Step 2 for this tracker. A part that sent you here is already loaded: run Step 0.5 for that tracker, do not load it again; a box it made stays (never deleted) when the row refuses. These skills own a tracker: `reconnaissance` (`reconnaissance-patterns`), `tracker-hygiene` (`tracker-hygiene-log`) and, in the `buddy` plugin, `codescout-pika` (`codescout-usage-frictions`, `codescout-usage-hookify`) and `prompt-hamsa` (`prompt-hamsa-audit-log`).
3. **Writer list.** Refuse the tracker, before `inventory`, when an installed skill or hook still writes it by path. Name the writer in the refusal and stop. Reading the record text and finding it looks like a plain log is not a reason to proceed. The writer is the reason. No tracker is on the list today.
4. **Catalog facts.** `apply` can refuse because the identity cutover has not moved the sources' catalog-only facts into files. When the refusal names the cutover: run `codescout cutover plan`, show it, and on the user's word run `cutover export` and commit that export by exact names: take `git status --porcelain --untracked-files=all` BEFORE `cutover export --json` (save it as `$(git rev-parse --absolute-git-dir)/tracker-migration/cutover.before.txt`, like Step 5's snapshot); run `mkdir -p "$(git rev-parse --absolute-git-dir)/tracker-migration"`, then save the stdout to `$(git rev-parse --absolute-git-dir)/tracker-migration/cutover.export.json` (the redirect keeps the file whatever the exit code). On exit 2 (`{"ran": false, "reason": ...}`) show the reason and stop; the jq below would fail on it. If it exits 1 and `.apply.refused` or `.report_errors` is non-empty, the export is partial: show them to the user and STOP; never commit a partial export as complete. Otherwise `jq -r '[.apply.written[], .apply.renamed[][], .apply.unchanged[]] | unique | .[]' <that file> > "$(git rev-parse --absolute-git-dir)/tracker-migration/cutover.names"` (a rename's old path is never in `written`; on a re-run `unchanged` holds what the first run wrote). Stage and commit with `--pathspec-from-file`, and compare staged against names as in Step 8: a path the compare shows that you did not stage, leave it and tell the user. Also compare a new `git status --porcelain --untracked-files=all` with the snapshot (a porcelain line becomes a path by dropping its 3-character status prefix): the paths that differ must be a subset of the names set, since `unchanged` files do not change status. Show any path in the difference that is not in the names to the user and leave it alone before this tracker. When the refusal says there is no old catalog: ask the user whether this repository ever had one. Only on a "no", re-run the same command with `--no-old-catalog` added: `codescout trackers apply <mapping> --project <repo> --no-old-catalog --json`. A `-wal` or `-shm` message about the old catalog is not this refusal. It is exit 2 with `{"ran": false, "reason": ...}`, and the flag does not bypass it. Running codescout sessions do not cause it: a catalog that a server holds open is read through a snapshot (codescout `4c81a3e0c`), so do not stop any session for it. The message means a stale `-wal` or `-shm` that no process holds, or a `-journal` with bytes. Show the reason and stop for the user: that catalog needs a `PRAGMA wal_checkpoint(TRUNCATE)`. Do not ask the old-catalog question for it. A binary older than `4c81a3e0c` refuses every catalog that a server holds: tell the user to rebuild, not to stop the sessions.
5. **Move-out outcomes** for a tracker that is not a ledger of records: a snapshot becomes a report, a policy becomes conventions, by `doc(move)`, on the user's word. A repo with no `PREFIX-N` ledgers uses the `sections` and `whole` kinds in the mapping (see [references/mapping.md](references/mapping.md)).

## Step 0.5 - Hygiene and layout first (before the loop)

Run this step for every tracker, before an owning skill is loaded (Step 0.2). An agent that a migration part sent here has not run items 2 to 4: run them now. Then take Pick's row check for that tracker (its plan row; the refusal of `archive` and `no-box`) and go on to the owner of Step 0.2, or to Step 2 when it has none. Skip the whole step only for `docs/trackers/tracker-hygiene-log.md`: `tracker-hygiene` moves it through its own migration part, which enters the loop at Step 2 for that log. Each skill below has its own gate; wait for the user there.

1. **Old hygiene log.** When `docs/trackers/tracker-hygiene-log.md` exists and is not the tracker in hand, load skill `codescout-companion:tracker-hygiene` and run it first. It moves its own log into the hygiene box, then sweeps.
2. **Sweep.** Run `codescout box hygiene list --all | grep -E '  Sweep [0-9]{4}-[0-9]{2}-[0-9]{2}$'`. Each line ends with the title `Sweep YYYY-MM-DD`; the title date decides, not the date in the key. The greatest title date is the newest sweep. When that date is not today, or there is no line or no hygiene box, load `codescout-companion:tracker-hygiene` and run it.
3. **Plan.** Run `codescout box runtime/runtime list --status open | grep -E '  Box layout [0-9]{4}-[0-9]{2}-[0-9]{2}$'`. Each line ends with the title `Box layout YYYY-MM-DD`; the title date decides, not the date in the key. The newest open plan is the one with the greatest date. When there is none, or its date is before the newest sweep, load `codescout-companion:box-layout` and run it. Then read the plan with `codescout box runtime/runtime show <key> --full`.
4. The plan table has the columns `source | shape | target | reason`. Pick selects the rows this skill moves. When it selects none, say so and stop.

## The loop

Each step names its command and its stop point. Use `--json` on every command and read it through `jq` on the `@cmd_*` buffer, not whole. A tracker with hundreds of records overflows the output.

1. **Pick.** Take the newest open `Box layout` plan of Step 0.5. This skill's rows are those whose source is a path under `docs/trackers/` or `docs/issues/` that still exists and whose target is a box (`<box>/<collection>`, or `new:<template> <box>/<collection>`). A row with a collection address or `topic <name>` as its source belongs to `box-layout`; a path that no longer exists was moved or archived already. Propose an order: trackers that no code reads and no skill writes first, then smallest first, the owned trackers that are still live included (Step 0.2). Stop: the user may reorder. The target of each mapping is the plan's box and collection, and it must exist: `codescout box` lists it. When it does not (a `new:` row), run `box-layout`, which makes the box on the operator's word, then continue. This skill moves records only into an existing collection. A source with no row in the plan: run `box-layout` again; it files a newer plan. A source that the plan marks `archive` or `no-box` is never migrated, even when the operator names it. Refuse before any `inventory` call, any owning-skill load, any `codescout box new` and any `.gitignore` commit: name the plan row (its source and target cells), say that `tracker-hygiene` moves the `archive` rows and that `box-layout` moves a `no-box` source out on the user's word, and stop.
2. **Inventory.** `codescout trackers inventory <source> --json --project <repo>` (add `--kind` for a non-record tracker). Run it once, then query the buffer with `jq`; the queries are in [references/mapping.md](references/mapping.md). Writes nothing. This step runs even when the user supplies a mapping: compare it with the inventory. A section whose text matters goes `to = "readme"`; text is never retyped into `readme_body`. A supplied mapping that does otherwise: show the change as a proposal and stop for the user. Do not edit an approved mapping silently.
3. **Propose.** Draft the mapping yourself and show the one proposal screen of [references/mapping.md](references/mapping.md). The draft goes to `$(git rev-parse --absolute-git-dir)/tracker-migration/<key>.toml`, inside the git directory, so no staging command can pick it up. Never write it under the project tree. Stop: nothing is written to the project before the user approves.
4. **Approve.** The user approves or edits the screen. Only the user's reply moves you on. "Go on", "looks fine" and silence on a part you did not show are not approval of that part.
5. **Apply.** First save `git status --porcelain --untracked-files=all`; recovery needs it. Then `codescout trackers apply <mapping> --project <repo> --json > <apply.json>` (stdout to `$(git rev-parse --absolute-git-dir)/tracker-migration/<key>.apply.json`, a file Step 8 reads). Read the exit code, then the JSON. On exit 1 show each reason in `{"refused": [...]}`, propose the mapping fix, stop. On exit 2 go to [references/recovery.md](references/recovery.md).
6. **Check.** `codescout trackers check <mapping> --project <repo> --json`, before any commit. Parse by shape. `{clean: true, ...}` (exit 0): go on. `{clean: false, blocking: [...]}` (exit 1): show `blocking`. `{"refused": [...]}` (exit 1): show each reason; it is "not clean", not a crash. `{"ran": false, "reason": ...}` (exit 2): show the reason and go to [references/recovery.md](references/recovery.md). Every case except clean: stop, and the user decides between a mapping fix and re-apply, or a restore by exact names.
7. **Review.** Show: the check report with every `review` item (also `apply`'s `review`; read the `dropped` list when the binary reports one), `git diff --stat` beside `git status --porcelain --untracked-files=all` (the stat omits untracked files; new entry files are untracked until staged), the readme, and two sample entries. Say that most old open records are stale on day one: that is honest, and a `doc` status update re-confirms a record. Stop: the user approves the result. Assume nothing.
8. **Commit.** Only on the user's word, by exact names. The names are the union of `written`, `deleted` and `already_applied` from the last `apply --json` that exited 0. Never retype them: with hundreds of paths a dropped name leaves an entry file uncommitted. Write them to a file once and let git read the file. Each command is its own call.
   1. Save the apply output to `$(git rev-parse --absolute-git-dir)/tracker-migration/<key>.apply.json` when you run Step 5 (redirect stdout), then `jq -r '[.written[], .deleted[], .already_applied[]] | unique | .[]' <that file> > "$(git rev-parse --absolute-git-dir)/tracker-migration/<key>.names"`.
   2. `git add --pathspec-from-file="$(git rev-parse --absolute-git-dir)/tracker-migration/<key>.names"`
   3. `git diff --cached --name-only > "$(git rev-parse --absolute-git-dir)/tracker-migration/<key>.staged"`, then `LC_ALL=C sort <key>.names | diff - <(LC_ALL=C sort <key>.staged)` (full paths as above). Empty output means equal. A path you did not stage: leave it and tell the user; the pathspec commit excludes it.
   4. `git commit -m "<message>" --pathspec-from-file="$(git rev-parse --absolute-git-dir)/tracker-migration/<key>.names"`. The message carries one line that summarises the overrides and drops.
   `check` never runs after this commit: the sources are gone from `HEAD`, so it exits 2.

## Quick reference

| Command | Exit 0 | Exit 1 | Exit 2 |
|---|---|---|---|
| `inventory` | `{sources, mentions, sidecar}` | not used | `{"ran": false, "reason": "..."}` |
| `apply` | `{written, deleted, already_applied, review}` | `{"refused": [...]}` | `{"ran": false, "reason": "..."}` |
| `check` | `{clean: true, blocking, shortened, review}` | `{clean: false, blocking, ...}`, or `{"refused": [...]}` | `{"ran": false, "reason": "..."}`, also after the commit |

`check` prints `{"refused": [...]}` in three cases: the mapping file does not parse; a source path is not a normalised repository path; `target.existing` is `true` and no collection loads at the target folder.

A second `apply` with the same mapping writes nothing and reports the files as `already_applied`.

## Environment facts

- `apply` leaves an untracked `.codescout/` in the project (the write lock). Leave it. Never stage it, never delete it for the user.
- Mapping file: top-level keys come before any `[table]`; `[[sections]]` needs `source`. A date in `overrides` is a quoted `YYYY-MM-DD`.
- The mapping path is inside the git directory. The commit names never include it.
- The skill never pushes.

## Rules, and the excuses that break them

Never migrate a tracker on the writer list. Never migrate a source that the plan marks `archive` or `no-box`; the refusal names the plan row. Never start the loop before Step 0.5 has produced a plan, unless the tracker is `docs/trackers/tracker-hygiene-log.md` (Step 0.5). Never stage by directory or with a blanket flag. Never commit without a pathspec. Never commit without the user's word on the reviewed result. Never run `check` after the commit.

| Excuse | Answer |
|---|---|
| "It reads like a plain log, so the writer rule does not apply." | The writer is a skill or hook, not the content. Refuse and name it. |
| "The user said go on, so approval is given." | Approval covers what you showed. Show the review material (Step 7), then wait. |
| "Staging the folder is shorter." | The commit guard refuses it, and it can sweep in another session's work. Exact names. |
| "I will ask the user six questions first." | Draft the mapping and show one screen. Mark what you are unsure about on it. |
| "The commit already happened, so check now." | It exits 2. Check comes first. |
| "The operator named a tracker, so the plan does not matter." | The plan row wins. For `archive` or `no-box`, refuse and name the row. For no row, run `box-layout`. |

Red flags, stop and restart the step: a command run on a tracker you did not look up in the writer list; an `inventory` call on a source whose plan row is not a box target (the hygiene log has no row to check); a staging command with a directory in it; `git commit` with no `--`; the words "I assumed" about an approval.
