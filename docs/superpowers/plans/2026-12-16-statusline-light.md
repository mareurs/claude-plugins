# Light one-row status line Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A profile that holds the marker `buddy-statusline-light` draws one row (`model │ ctx │ 5h │ 7d │ ⎇ branch ✱n`) from `statusline-composed.sh`; without the marker the output is unchanged.

**Architecture:** One new function `render_light` in `buddy/scripts/statusline-composed.sh`, called right after the cache merge, followed by `exit 0`. It spends one `jq` call on stdin and one `git status` call. It starts no Python and no primary script.

**Tech Stack:** bash, `jq`, `git`. Tests are bash, in the style of `tests/test-statusline-primary.sh`.

**Spec:** `docs/superpowers/specs/2026-12-16-statusline-light-design.md`

## Global Constraints

- Marker file: `${CLAUDE_CONFIG_DIR:-$HOME/.claude}/buddy-statusline-light` (the script's `$_CFG`). Checked on every redraw.
- Row format: parts joined by a dim `│`: `<model> │ ctx N% │ 5h N% │ 7d N% │ ⎇ <branch> ✱<n>`. A missing figure leaves its part out. `✱` appears only when the count is above 0.
- Colors: percent text green below 60, yellow (`\033[33m`) from 60, red (`\033[31m`) from 85. Green is `\033[32m`, dim is `\033[90m`, reset is `\033[0m`.
- No marker → output byte-identical to today. `_maybe_refresh_cache` and `_merge_cache` still run in light mode.
- Directory for git: `<profile>/codescout-active/<session_id>` content when that file exists and names a directory, else `workspace.current_dir`, else `cwd` (the rule of `buddy/scripts/buddy_paths.py`).
- Plan, commits and docs are in English. Commit by explicit path. Do not push. Do not run `release.sh`: the version bump is the operator's call.

## Review Focus

- Engine sends no `rate_limits` and the cache is fresh: `5h`/`7d` come from the cache (profiles where the engine reports none).
- Engine sends no `rate_limits` and there is no cache: the row has no `5h`/`7d`, with no error text.
- Not a git repository, or `git` fails: the row has no branch part.
- Detached HEAD: `⎇ detached`.
- `used_percentage` is a float (`34.6`): the row shows `35%`.

---

### Task 1: `render_light` with tests

**Files:**
- Create: `tests/test-statusline-light.sh`
- Modify: `buddy/scripts/statusline-composed.sh` (new function and call after `INPUT=$(_merge_cache)`, currently line 173)
- Modify: `buddy/README.md` (one line after the `buddy-statusline-self-off` bullet, about line 80)

**Interfaces:**
- Produces: `render_light()` — no arguments; reads globals `INPUT` (merged JSON) and `_CFG`; prints exactly one line ending in `\n`, or nothing when no part exists. Returns 0.

- [ ] **Step 1: Write the failing tests** in `tests/test-statusline-light.sh`. Source `tests/lib/fixtures.sh`; end with `print_summary "statusline-light"`. Copy `new_sandbox`, `stub` and `render` from `tests/test-statusline-primary.sh`, but do not touch `buddy-statusline-self-off` in `new_sandbox`; a `stub` primary prints `SIBLING-PRIMARY`, a stub `statusline.py` prints `BUDDY-ROWS`. Add `new_repo <branch>`: `git init -q -b <branch>` in `$SANDBOX/repo`, one empty commit with `-c user.name=t -c user.email=t@t`, then one untracked file (so `✱1`). Add `plain()` = `sed 's/\x1b\[[0-9;]*m//g'`. `render` pipes `$INPUT` (JSON with `workspace.current_dir` = `$SANDBOX/repo`, `session_id` `s1`, model `test-model`, `context_window.used_percentage` 34, `rate_limits.five_hour.used_percentage` 12, `rate_limits.seven_day.used_percentage` 25) into the sandbox copy of the script. Tests, each with `pass`/`fail`:
  - `light: marker gives one row` — with the marker, `plain` output equals `test-model │ ctx 34% │ 5h 12% │ 7d 25% │ ⎇ main ✱1` and has exactly one line.
  - `light: no primary, no python, no caveman` — with the marker, a sibling primary stub, a `statusline.py` stub and a `.caveman-active` file, output holds none of `SIBLING-PRIMARY`, `BUDDY-ROWS`, `CAVEMAN`.
  - `light: removing the marker restores the composed output` — same sandbox without the marker: output holds `SIBLING-PRIMARY` and `BUDDY-ROWS`.
  - `light: stdin without rate_limits, no cache` — `plain` output equals `test-model │ ctx 34% │ ⎇ main ✱1`.
  - `light: stdin without rate_limits, fresh cache` — cache file `$CLAUDE_CONFIG_DIR/statusline-usage-cache.json` = `{"five_hour":{"utilization":40,"resets_at":"2030-01-01T00:00:00+00:00"},"seven_day":{"utilization":50,"resets_at":"2030-01-01T00:00:00+00:00"},"fetched_at":<now epoch>,"stale":false,"retry_after":0}`; output holds `5h 40% │ 7d 50%`.
  - `light: not a git repository` — directory without `.git`: `plain` output equals `test-model │ ctx 34% │ 5h 12% │ 7d 25%`.
  - `light: detached HEAD` — after `git checkout -q --detach`: output ends `⎇ detached ✱1`.
  - `light: codescout-active marker wins` — file `$CLAUDE_CONFIG_DIR/codescout-active/s1` holds the path of a second repo on branch `feat`: output holds `⎇ feat`.
  - `light: float percent rounds` — `used_percentage` 34.6: output holds `ctx 35%`.
  - `light: color thresholds` — `used_percentage` 59, 60, 85: the raw `ctx` text carries `\033[32m`, `\033[33m`, `\033[31m` respectively.

- [ ] **Step 2: Run the tests; expect FAIL**

Run: `bash tests/test-statusline-light.sh`
Expected: `light: marker gives one row` fails (the composed output is not the light row); the final line reports failures and the exit code is 1.

- [ ] **Step 3: Implement `render_light()`** in `buddy/scripts/statusline-composed.sh`, defined and called directly after `INPUT=$(_merge_cache)`:

```bash
if [[ -f "$_CFG/buddy-statusline-light" ]]; then
  render_light
  exit 0
fi
```

  `render_light` approach: one `jq -r` over `INPUT` printing one field per line (model, ctx, 5h, 7d, session id, `workspace.current_dir // cwd`, then a final sentinel line), read with `readarray -t`, as `statusline/bin/statusline.sh` does. Resolve the directory per Global Constraints (`$(<file)` for the marker, no `cat`). Run one `git -C "$dir" status -b --porcelain 2>/dev/null`; branch from the `## ` line: text up to `...` or the first space; `HEAD (no branch)` → `detached`; `No commits yet on X` → `X`; `✱` = number of remaining lines. Build the parts in an array, join with `printf` using the dim `│`. Percent: `printf '%.0f'` then compare the rounded integer to 60 and 85. When the array is empty, print nothing.

- [ ] **Step 4: Run the tests; expect PASS**

Run: `bash tests/test-statusline-light.sh && bash tests/test-statusline-primary.sh && bash tests/test-statusline-cache.sh`
Expected: each suite ends `0 failed`; exit code 0.

- [ ] **Step 5: Document the marker.** In `buddy/README.md`, add a bullet beside the two markers: `buddy-statusline-light` draws one row (model, `ctx`, `5h`, `7d`, branch) and skips the primary script, Buddy's rows and the caveman badge; remove the file for the full display. Update the header comment of `statusline-composed.sh` (the marker list) the same way.

- [ ] **Step 6: Run the repo suite and commit**

Run: `./tests/run-all.sh`
Expected: no new failures against the same run on `main` before the change.

```bash
git add tests/test-statusline-light.sh buddy/scripts/statusline-composed.sh buddy/README.md
git commit -m "feat(buddy): light one-row statusline behind the buddy-statusline-light marker

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>" -- tests/test-statusline-light.sh buddy/scripts/statusline-composed.sh buddy/README.md
```

### Task 2: Measure both modes

**Files:**
- Modify: `docs/superpowers/specs/2026-12-16-statusline-light-design.md` (new `## Measured` heading).

**Interfaces:**
- Consumes: Task 1's marker and the real checkout scripts.

- [ ] **Step 1: Time 50 redraws per mode** with the real primary and Python, in a scratch profile: `CLAUDE_CONFIG_DIR=$(mktemp -d)`, stdin the JSON of Task 1's `render`, `bash buddy/scripts/statusline-composed.sh` in a `for i in $(seq 50)` loop under `time`, once without and once with `touch "$CLAUDE_CONFIG_DIR/buddy-statusline-light"`. No credentials in the scratch profile, so no network fetch runs.
  Expected: two wall-clock totals. Light is lower. If it is not, stop and report the numbers.

- [ ] **Step 2: Record and commit.** Add `## Measured` with both totals and the machine date to the spec; if the two `jq` calls of `_maybe_refresh_cache` are the largest part of the light path, add one sentence naming it as a follow-up (do not change the code).

```bash
git add docs/superpowers/specs/2026-12-16-statusline-light-design.md
git commit -m "docs(spec): measured redraw cost, light vs full

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>" -- docs/superpowers/specs/2026-12-16-statusline-light-design.md
```
