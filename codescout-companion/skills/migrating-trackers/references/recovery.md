# Recovery: an apply that stopped, a restore, late records

Read this when `apply` exits 2, when `check` is not clean and the user wants the files back, or when a record arrives after the migration.

## Before apply: the snapshot

Run `git status --porcelain --untracked-files=all` before `apply` and keep the output. Plain `--porcelain` collapses an untracked folder into one line (`?? docs/trackers/ledgers/`), which names no file. With `--untracked-files=all` every file has its own line. This snapshot is the only record of what the tree held before the migration wrote anything.

## Check exited 2

`check` writes nothing, so there is nothing to restore. The JSON is `{"ran": false, "reason": "<one line>"}`. Show the reason and stop. Two common causes: a source is "not in HEAD" (the migration was already committed, so `check` cannot run; that is expected after the commit), or the tree is not what `apply` left. Do not re-run `apply` to get past it.

## Old catalog side files (`-wal` or `-shm`)

A message about the old catalog's `-wal` or `-shm` file is exit 2 from `apply`, `{"ran": false, ...}`. `--no-old-catalog` does not bypass it. Show the reason and stop for the user. Running codescout sessions are not the cause: a catalog that a server holds open is read through a snapshot (codescout `4c81a3e0c`), so do not stop any session. The message means a stale `-wal` or `-shm` that no process holds, or a `-journal` with bytes; the remedy is `PRAGMA wal_checkpoint(TRUNCATE)` on the catalog. If the message still tells the user to stop every codescout process while sessions run, the binary is older than `4c81a3e0c`: rebuild it. Do not ask whether the repository ever had an old catalog.

## Apply exited 2

The stop JSON is `{"ran": false, "reason": "<one line>"}`. It carries no `written` or `deleted` list. Show the reason, then:

1. **Fix the cause and re-run the same `apply`.** The user decides on the cause fix and makes it (or says "fix it"); you may inspect read-only. Keep the first `git status --porcelain --untracked-files=all` snapshot: do not take a new one before the re-run. A run completes the one before it: a file already written comes back under `already_applied`, so the union of `written`, `deleted` and `already_applied` of the run that exits 0 is the full set. This is the first choice.
2. **Restore.** Only if the user wants the tree back. Take `git status --porcelain --untracked-files=all` now and compare it with the snapshot. In a shared checkout a peer may have changed other files since the snapshot: not every difference is the migration's. Restore only a differing path that `apply` could have touched: under the target collection folder, a source path, the sidecar, or a markdown file the inventory lists as a citation mention. Show every other differing path to the user and leave it alone. Restore by exact names: `git restore --source=HEAD --staged --worktree -- <tracked names>`; remove an untracked new file by its exact name with a plain `rm -- <name>`. Never restore or remove a directory. Never touch the untracked `.codescout/`.

A dirty path under `docs/trackers/` that the plan does not write or delete is another session's work. `apply` refuses on it; do not clear it to get past the refusal.

## Check is not clean

Show `blocking`. The user chooses: fix the mapping and re-run `apply` (a mapping fix with the same files is an idempotent re-run), or restore. After an `apply` that exited 0 the exact list exists: restore exactly the union of `written`, `deleted` and `already_applied` from that apply's JSON, by those names, and nothing from a snapshot difference. Writes nothing by hand either way.

## Late records

A record that was appended to the flat file after the migration, for example on a branch, merges back as a modify/delete conflict.

1. Resolve the merge by keeping the merged flat file, and **commit the merge first**. `apply` reads the sources at `HEAD`; an uncommitted merge is invisible to it.
2. Run `inventory` on the flat file.
3. Draft a mapping with `target.existing = true` and no `[schema]`. Every `sections` entry has `to = "drop"`: in this mode `apply` writes no readme and refuses `readme`.
4. Show the proposal screen, get approval, then run Steps 5 to 8 of the loop. The run writes entries only for tokens the collection lacks, refuses a token whose text differs from its entry, and deletes the flat file again.
