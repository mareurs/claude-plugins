---
kind: entry
status: fixed
title: tracker-hygiene reads no instruction surface, so rules duplicated across CLAUDE.md, AGENTS.md, system-prompt.md, guides and memories drift unseen
closed: 2026-12-08
created: 2026-12-02
entry_kind: bug
log:
- '2026-12-02 open created codescout:175897b1-2a31-4822-a506-567394f7ea64'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
- '2026-12-08 open -> fixed codescout:anonymous'
severity: low
status_since: 2026-12-08
---

**Summary:** The `codescout-companion:tracker-hygiene` sweep (detectors D1–D13) reads trackers, the index, the catalog, bug files, augmentations, session logs and memories. No detector reads the instruction surfaces that an agent receives each session, or compares them with each other: `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `.codescout/system-prompt.md`, the codescout `server_instructions` and project map, the `get_guide` guides, the box readmes and the memories. Rules duplicate across these surfaces, drift apart and go stale, and the sweep reports nothing. Every repository that runs the sweep is affected; the evidence below was measured in codescout.

**Symptom:** Measured by hand in codescout on 2026-12-02 (HEAD `851c9e108`, then `codescout:689a15829`):

- `CLAUDE.md` § Bug Tracking, § Boxes and half of § Session Intelligence Trackers restated the server project map (`bugs: codescout box quality/bugs`), the bugs box readme, the bootstrap guide and `.codescout/harness.md`. They were removed by hand in `codescout:689a15829`.
- `.codescout/system-prompt.md` (5743 bytes) duplicates most of its own content: Entry Points and Key Abstractions = memory `architecture`; Navigation Strategy steps 1–4 and 6 = the `server_instructions` quickref and Iron Laws 4–5; the gate bullet = `CLAUDE.md` § Development Commands; `RecoverableError` vs `bail!` = memory `conventions` line 57; `workspace=` = `server_instructions` and every tool schema; SHA + patch-id = `CLAUDE.md` § Git Workflow.
- That file never fits the MCP instructions channel (`CLIENT_INSTRUCTIONS_CHAR_LIMIT` = 2048 characters; the static slice takes 1319). The status reads `(status trimmed: custom instructions)`, so its content arrives once, in a tool response, and is not persistent. A sweep that sizes surfaces against their channel would see this.
- `AGENTS.md` still says that `CLAUDE.md` holds "bug tracking" after that section was removed: a stale pointer between two instruction files.
- `CLAUDE_MD_BYTE_BUDGET = 7_600` (codescout `src/prompts/mod.rs`) was not lowered when text moved out of `CLAUDE.md`, though its doc comment says the budget "is lowered in the commit that moves text out".

**Reproduction:** Read the detector table in `codescout-companion/skills/tracker-hygiene/SKILL.md` lines 106–116 at `ac195bd80dba2501311c0686c7d485d23b0a9fe2`. No row takes an instruction file as input. D13 finds "two topics on one subject" only among memory topics, and D11 checks that a promotion pointer resolves, not that its destination now duplicates another surface. A sweep was not run for this filing.

**Root cause:** The detector set is defined over tracker-like documents. Instruction surfaces are outside its scope, and SKILL.md says that "a drift outside these detectors is a `miss` `meta` entry", so this class is only reported when a person happens to notice it.

**Evidence:** The duplicate map above was made by reading each surface in codescout on 2026-12-02: `CLAUDE.md`, `AGENTS.md`, `.codescout/system-prompt.md`, `src/prompts/source.md` (the `server_instructions` slice), `get_guide("box")`, the `project-activation-bootstrap` guide, `codescout box quality/bugs` (the readme), and the memories `architecture`, `conventions` and `gotchas`. Citations of `CLAUDE.md` headings by name were found with grep in `tests/` and `src/`; those headings must stay as pointers.

**Fix:** Add a detector (proposed: D14, instruction-surface drift) that runs every sweep and, with each finding gated by the owner in Phase 4:

1. lists the instruction surfaces of the repository, for each harness that loads them, and the channel and byte budget of each;
2. finds a rule stated on two or more surfaces, and proposes to keep it on the one surface that reaches its reader before the first step and survives compaction, leaving a one-line pointer where tests, scripts or docs cite the heading by name (grep the citations first);
3. flags a stale pointer: a surface that says another holds X when it does not;
4. flags a byte-budget ratchet (a constant such as `CLAUDE_MD_BYTE_BUDGET`) that was not lowered after the file shrank, and a custom prompt larger than the persistent channel it is meant for;
5. lists project rules that every project would need, as candidates for the generic surface of the tool (a guide, not the capped server instructions).

**Resolution:** D14 now runs in every sweep. It inventories repository instruction candidates, then verifies each actual channel with the harness or server. The reference covers duplicate rules, stale pointers, overflow, budget ratchets and candidates for a generic guide. Each proposal gets an individual approval; a dirty source waits for the editor. The primary skill stays below its 15,360-byte cap.

**Tests added:** `codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh` now tests D14's registration and measures a disposable repository with root and scoped files, ignored instruction files, a staged edit and UTF-8 byte/character counts. The fixture caught misclassification of a nested CodeScout prompt. The hygiene, skill-call legality and skill positional-token suites passed.

## Fix provenance

- **SHA:** 2a903db7318adb61c517b7861982b100ca21ece5 (main)
- **patch-id:** 128cdfb31e96c4e92016238bc9831bd1748ce133

**Related:** `2026-11-24-no-harness-identification-and-no-tooling-to-clean-up-route` (closed as a feature request; its item 2, "Project cleanup", is this class across harnesses). This entry is narrower: the hygiene sweep already runs on a schedule and is the place that can see the drift. Hand cleanup: `codescout:689a15829`.

## Closed

D14 is part of every tracker-hygiene sweep. Verified its read-only inventory on this checkout and in the fixture, and validated the updated skill and test contracts.
