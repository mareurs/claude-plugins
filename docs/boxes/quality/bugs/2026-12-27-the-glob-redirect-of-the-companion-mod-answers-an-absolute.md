---
kind: entry
status: fixed
title: The Glob redirect of the companion mod answers an absolute pattern with no files
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: high
status_since: 2026-12-27
---

**Summary:** In Claude Code the mod answers a native Glob with an absolute pattern (`/repo/**/*.ts`) with an empty list, although files match. The agent concludes that no such file exists.

**Symptom:** the result holds `numFiles: 0, filenames: []`.

**Reproduction:** `tree(glob="<repo>/**/*.ts")` in a repository that holds `src/app.ts`; measured with codescout 0.15.0 on commit f4458db0.

**Root cause:** `codescout-companion/hooks/register.ts:650-655` sends `a.pattern` to `tree` as `glob`. `tree` matches the glob below its `path`, so an absolute glob matches nothing. The handler drops the line `0 files` and builds an empty native result from the rest. The code was read; the call in the mod itself was not run.

**Evidence:** `{"glob":"<repo>/**/*.ts"}` => `0 files`; `{"glob":"**/*.ts","path":"<repo>"}` => `<repo>/src/app.ts`, `1 files`.

**Fix:** split the pattern before the call, as the Glob refusal in `codescout-companion/hooks/core/pre-tool.mjs` does: the fixed start becomes `path`, the rest `glob`. Move that split to one function in `hooks/core/` that both use.

**Tests added:** none for the mod. The refusal has one: `tests/lib/ways-out-cases.mjs`, the Glob cases.

**Resume:** move the split to a shared function, use it in the Glob handler, and add a case beside `Glob: answered with the paths from tree` in `codescout-companion/tests/companion-mod.test.ts`.

## Closed

Fixed in ecf77d33: `splitGlob` (`hooks/core/io.mjs`) moves the fixed start of an absolute, `./` or `../` pattern into `path`, for the Glob handler of the mod and for the refusal text. The mod test asserts the arguments sent to `tree` (red before the fix). Not run in a live Claude Code session. Reaches the profiles with the next `/reload-plugins`; a git-source install needs a release.
