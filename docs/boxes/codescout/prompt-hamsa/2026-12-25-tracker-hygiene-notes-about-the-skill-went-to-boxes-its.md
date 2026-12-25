---
kind: entry
status: open
title: 'tracker-hygiene: notes about the skill went to boxes its maintainers never read, and the doctor''s own findings were hidden from the sweep'
created: 2026-12-25
entry_kind: audit
log:
- '2026-12-25 open created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-25
---

**Symptom:** about 60 open `meta` notes about the skill lay in the hygiene boxes and flat logs of 7 repositories; the skill's own repository held 3. Sweeps recounted what the doctor and the inventory had already counted, or skipped it.
**Prompt under audit:** `codescout-companion/skills/tracker-hygiene/SKILL.md` (15.2 KB before and after) and its `references/`.
**Read-as-stranger gap:** "file a `meta` entry" names a kind, not an owner, so each agent filed it where it stood. "Do not improvise D6/D7" was heard as "do not report what the doctor printed": three of four models did worse with the skill than without it (case 06). `doc(...)` was read as an MCP tool. `codescout box hygiene check` listed without `--all`, so it never read a `done` sweep and always came out clean.
**Recommended next move:** done: one owner for a note (`quality/frictions` of the skill's repository, operator's yes first), D7 reads four doctor checks, D12 reads the inventory's sizes, D2 archive moves join the archive batch, box creation moved to `references/migration.md`, second size script deleted.
**Eval status:** present (12 cases, 2 held out; 4 models; n=3; judges 96.1% agreement, 0 failed canaries of 24). Case 11 first scored 0.5 on every arm because it asked a model without tools to act; the question was changed and all arms ran again.
**Prediction:** cases 05, 06 and 08 rise with the new text; a clause that the old text already passes adds nothing.
**Confidence:** medium. The cases were written by the author of the fix, and no full sweep has run on the new text yet.
**Outcome:** held. without -> old -> new, mean of the four models: value 0.48 -> 0.72 -> 0.99, friction 0.41 -> 0.95 -> 0.99. Cases 09 and 10 passed with the old text already, so their clauses were cut to a few words. Baseline: `eval/baselines/2026-12-25/tracker-hygiene/`.
