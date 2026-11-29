---
kind: entry
status: open
title: 'Exotic REPL behaviours: file edge cases, denied calls return errors, Grep and Bash shapes, parallel calls'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** Exotic REPL behaviours measured on 2026-11-29 (build 2.1.332, profile ~/.claude-codemode, companion redirect at commit 8c64e32e). File redirect, from one script: an empty file reads as numLines 0; a file with no trailing newline reads right; CRLF and emoji round-trip byte for byte; a path with a quote and a dollar sign works (shell quoting holds); a 300 KB file reads whole and identical (the cat reply is buffered, the redirect re-reads it with $.fs.read); an offset past the end gives empty content with the true total; an overwrite reports type update; replace_all replaces every match; 10 parallel Write calls all land; a symlink reads through. Fixed in the same pass: an Edit that codescout refuses (ambiguous old_string, no match) or a Write on a protected path now returns codescout's own text in the deny (before: the guard's generic "edit_code is the safer path").

**Other behaviours:** (1) a denied call does not throw: tools.Edit, tools.Bash and tools.Read return {error: "..."} (the write(), edit() and file() globals do throw), so a script must test .error. (2) native Grep from a script returns {mode, numFiles: 0, filenames: [], content: "<codescout text>"}: numFiles is 0 even with matches, the text is in content. (3) native Glob returns real filenames. (4) native Bash returns the raw stdout; exit 3 is a deny whose text holds the exit code and both streams; a long output (seq 1 20000) returns the envelope with an output_id (@cmd_...), so the script must query the buffer instead of getting the stdout. (5) 32 parallel codescout calls finish in 2.6 s. (6) Promise.all rejects on the first rejection; setInterval ticks while a script sleeps. (7) searchTools("box add entry") ranked ArtifactData and AskUserQuestion first, not the box tool.

**Open:** whether a script wants Bash's whole stdout for a long output (today an envelope; the redirect chose that so the script keeps the id); the Grep numFiles of 0.
