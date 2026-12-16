# Light one-row status line (marker `buddy-statusline-light`)

Status: approved 2026-12-16 (operator answer through Broca: "go with the marker").

## Intent

The composed shell status line (`buddy/scripts/statusline-composed.sh`) draws several rows. It runs
`statusline/bin/statusline.sh`, then `buddy/scripts/statusline.py` (a Python start per redraw), then the
caveman badge. The operator wants a lighter variant: one row, cheaper to draw. One profile must be able to
run both ways, and switch without a restart.

## Goals

- One row: `Sonnet 5.5 │ ctx 34% │ 5h 12% │ 7d 25% │ ⎇ main ✱1`.
- A profile switches by `touch` / `rm` of the marker `<profile>/buddy-statusline-light`. The next redraw
  shows the change.
- Light mode starts no Python and no primary script, and draws no buddy rows and no caveman badge.
- No marker: output is byte-identical to today.

## Non-goals

- `code-status` (the mod). Another session edits its rate-limit code. It may read the same marker later.
- A per-session switch (env var). The repo moved display switches from env vars to profile markers
  (commit `224ba0de`), and one job gets one method.
- A new slash command. `touch` / `rm` is the documented way, next to the two existing markers.

## Constraints

- Pure bash and `jq` (the script already requires `jq`). `git` is optional: no git row part when it fails.
- Rate limits keep working in profiles where the engine sends none: light mode still runs
  `_maybe_refresh_cache` (background, throttled to once per 5 minutes) and `_merge_cache`. Without the
  refresh, a light-only profile would show an old cache as current.
- Colors as in `code-status`: green below 60%, yellow from 60%, red from 85%. A missing figure is left out.

## Approaches

1. **Marker file, early branch in the composed script (chosen).** Matches the two existing markers, live
   switch, one method. The cost: a second renderer inside the same script.
2. Env var in `settings.json`. Fixed at session start, so one profile cannot switch live. It also adds a
   second method for a display switch.
3. A separate light script and a second `statusLine` command. Switching means editing `settings.json` and
   restarting. Two scripts to keep in step.

## Design

After `INPUT=$(_merge_cache)`, one test: `[[ -f "$_CFG/buddy-statusline-light" ]]` → `render_light`, then
`exit 0`. `render_light`:

- One `jq` call over `INPUT`: `model.display_name`, `context_window.used_percentage`,
  `rate_limits.five_hour.used_percentage`, `rate_limits.seven_day.used_percentage`, `session_id`, the
  working directory (the field name is verified in the plan, step 1).
- Directory for git: the codescout-active marker `<profile>/codescout-active/<session_id>` when it exists
  (read with `$(<file)`, no process), else the stdin directory. This is the rule of the primary script.
- One `git -C <dir> status -b --porcelain`: the branch (`detached` on a detached HEAD) and `✱` the number
  of changed paths. No `git` or no repository: that part is left out.
- One `printf` builds the row from parts that exist, joined by a dim `│`.

## Left to the builder

Exact color codes (reuse the ones in `statusline/bin/statusline.sh`), the `jq` field for the directory, and
the test list. Tests go in `tests/test-statusline-light.sh`, modeled on `tests/test-statusline-primary.sh`.
`buddy/README.md` gets one line beside the two markers.

## Measure

After the build, time 50 redraws per mode and record the totals in a `## Measured` section of this
document (Task 2 of the plan). If the two-`jq` refresh check dominates the light path, file a follow-up.
Do not fold it into this change.

## Measured

2026-12-16, Linux workstation, bash 5.3, 50 redraws per run, real primary script and real
`statusline.py`, scratch profile with no credentials and no usage cache (so no network and no cache
reads), scratch git repo:

| Mode | Run 1 | Run 2 | Per redraw |
|---|---|---|---|
| full (no marker) | 5.87 s | 6.21 s | about 120 ms |
| light (marker) | 0.93 s | 1.09 s | about 20 ms |

Light is about six times faster. The light path here is one `jq`, one `git` and the bash start. A profile
with a usage cache adds the cache reads of `_maybe_refresh_cache` (two `jq` calls) and `_merge_cache` (one
`jq` call) to every redraw, and those are not in this figure. If they matter, merge them into one `jq`
call in a follow-up.
