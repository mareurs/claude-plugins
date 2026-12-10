---
kind: entry
status: open
title: A REPL result or log over 30,000 characters is cut to the first 18,000 and the last 12,000 characters, with the uncut text saved to a file
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: one REPL script returning a 45,000-character string and logging a 35,000-character one, build 2.1.332, 2026-11-30
status_since: 2026-11-30
topics:
- code-mode
- repl
- truncation
- limits
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

**What:** a script that returned a 45,000-character string (lines of 47 characters, numbered L00000...) gave the model the first 18,000 characters (up to about line 374), then the marker `... [15024 chars elided] ...`, then the last 12,000 characters (from about line 688 to the end, L00937: 18,000 + 15,024 + 12,000 = 45,024). A `self.log` of 35,000 characters was cut the same way (marker `[5050 chars elided]`; 18,000 + 5,050 + 12,000 = 35,050). The result carried a log line first: "Part of this output was cut. The uncut text is saved to: <profile>/projects/<project>/<session>/tool-results/uncut-<id>.txt".

**Checked by:** one script on build 2.1.332, profile ~/.claude-codemode, in this session. It confirms the third-party claim (claude-code issue 111373, see the research fact of the same day): 18,000 first + 12,000 last, for a result and for a log, and a path to the whole text.

**Not known:** the threshold (a value between 30,000 and 35,000 is assumed, not bisected: the two probes were 35,000 and 45,000); whether the cut applies per log line, per call or to the sum of all logs and the result of one script.

**Why it matters:** a script that returns a list tool's raw output near or over 30 KB gets the middle cut, silently for the data (the marker says how many characters), and the model can read the uncut file only with another call. The cheap defence is in the script: return a count and the first rows, not the whole result. A tool that puts counts and a cursor at both ends of a big output survives the cut. (A probe like this one costs the reader the same 30 KB: return the length, not the text.)
