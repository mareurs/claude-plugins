---
kind: entry
status: fixed
title: 'migrating-trackers: the rule that record text never passes through the agent blocks the classification the mapping needs'
closed: 2026-12-07
created: 2026-11-28
entry_kind: bug
log:
- '2026-11-28 open created codescout:5fa0112c-e156-4190-8c8b-ba18b8de369b'
- '2026-12-07 open -> landed codescout:474b43ce-7478-43f2-8127-fb23aca94d2d'
- '2026-12-07 landed -> fixed codescout:474b43ce-7478-43f2-8127-fb23aca94d2d'
severity: medium
status_since: 2026-12-07
---

**Summary:** The `migrating-trackers` skill forbids the agent to read tracker records. A correct mapping needs that reading. The agent either guesses the mapping or breaks the rule.

**Symptom:** `codescout-companion/skills/migrating-trackers/SKILL.md` says: "Record text never passes through you. You do not write an entry file, retype a record or paste a record body into a mapping." Step 2 then limits the agent to `jq` queries on the `inventory` output. The inventory cannot settle these items without reading the entry:
- A body status and an index status that disagree. In report-poc `docs/trackers/lane-prose/session-log.md`, F-2 reads `open` in the body (line 431), `mitigated` in the index, and `**Status (updated):** mitigated` on line 438. Only the text shows which one is current.
- A record with no status line. F-38 has none. The index gives `fixed-verified`, but `status_none` takes one value for all such records.
- Free-text status words. The same tracker has `fixed-verified as a *finding*`. `docs/trackers/data-readiness-detached-app-session-log.md` has 25 distinct raw status strings, for example `validated. #81(a) closed` and `mitigated. the deterministic window is fixed and tested. the link to the ci flake is not proven`. Each needs a `status_map` entry, and the right class depends on what the entry says.
- Dates. `check` reports `status "fixed" is terminal but the entry has no closed date` and `has a terminal status, and no archived: line`. The skill does not say how the agent finds the right `closed` value. It must read the entry.

**Reproduction:** At claude-plugins commit `794ce5ed9c220ad92c93eb76d9439e82e6166423`, in report-poc run the skill on `docs/trackers/lane-prose/session-log.md`. Run `codescout trackers inventory docs/trackers/lane-prose/session-log.md --json` and read `.sources[0].disagreements`, `.no_status` and `.status_values`. Try to write `status_map`, `status_none` and `overrides` by following Step 2 and Step 3 without opening the file.

**Root cause:** The rule mixes two things. Retyping a record is risky: one changed character breaks the byte comparison that `check` does. Reading a record is not risky, and it is the only way to classify it. The skill bans both.

**Evidence:** The user said, in the session of 2026-11-28: "pt clasificare buna agentul TREBUIE sa poata citi intrarile" (for a good classification the agent must be able to read the entries). The user also said the records are ledgers of the repository, which the agent can already read.

**Fix:** Change the rule to: the agent must not retype or paste record text, because `apply` copies it; the agent should read every record that the inventory flags (`disagreements`, `no_status`, `status_values` outside the declared vocabulary, `possibles`, records with a stated date) before it writes the proposal screen. Add that step to Step 3. Say in the skill which fields of a terminal entry (`closed`, `archived`) the agent must settle, and where it finds them.

**Tests added:** None in this entry.

**Resume:** Edit `SKILL.md` (intro paragraph and Steps 2 and 3). Then run the skill again on a tracker with a body and index status that disagree and confirm that the proposal screen cites the lines the agent read.

## Now

Text fixed in 7c2752b9 (SKILL.md intro and loop step 3, mapping.md query and screen part 4); suite 214 passed, 0 failed.
Open: the Resume line. No agent run has used the new text on a tracker whose body and index status disagree.

## Closed

Fixed in 7c2752b9. Resume check done 2026-12-07 (scenario S9, Sonnet, n=1): on a tracker with a body and index status that disagree, the proposal screen cited the lines read and set closed from the text; apply and check were clean on a copy. No control run with the earlier text.
