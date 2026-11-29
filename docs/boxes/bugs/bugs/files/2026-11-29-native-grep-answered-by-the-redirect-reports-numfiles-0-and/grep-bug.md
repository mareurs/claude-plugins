**What:** A native Grep answered by the companion redirect returns the codescout summary as `content` text, with `numFiles: 0`, `filenames: []` and `numLines: 6`, even for `output_mode: "files_with_matches"`. A script or mod that reads `filenames` sees no match.

**Seen:** 2026-11-30, Claude Code 2.1.332, REPL script: `tools.Grep({pattern:'TOOLS_LISTED', path:'.../hooks', output_mode:'files_with_matches'})` gave "4 matches in 3 files" in `content` and `numFiles: 0`.

**Wanted:** for `files_with_matches` (and `count`) the redirect fills `filenames` and `numFiles` from codescout's `grep(mode="files")` answer.

**Not verified:** where register.ts maps the codescout reply to the Grep output schema; whether a model reads `content` only (then only scripts are hit).
