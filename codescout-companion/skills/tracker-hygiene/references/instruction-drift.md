# D14 instruction-surface drift

Run D14 on every sweep, including a thin sweep. Gather evidence in Phase 2, turn it into findings
in Phase 3, and take each finding to its own Phase 4 approval. Compare rules that address the
same reader and decision. Repetition may be necessary when separate harnesses load separate files.

## Inventory the effective surfaces

Run `python3 <skill dir>/d14_inventory.py <repo>` to list repository file candidates. The rows
carry the checkout-relative path, harness candidate, resolved source, Git state, byte count and
UTF-8 character count. An ignored root instruction file can appear as `local`. A `dirty` row has
staged or unstaged changes. The script prints no file contents. A path alias with the same
resolved source is one copy of a rule.

| Candidates | Channel to verify |
|---|---|
| `CLAUDE.md`, `CLAUDE.local.md`, `.claude/rules/` | Claude Code instruction loading for this directory and harness profile |
| `AGENTS.md`, `AGENTS.override.md` | Codex instruction loading for this directory, including overrides and any delegation to another file |
| `.codescout/system-prompt.md`, CodeScout `server_instructions` and project map | MCP initialization instructions if actually included, or the tool response that carries the text |
| `get_guide` guides, box readmes and project memories | On demand, except for excerpts the measured harness injects automatically |

Verify which files this checkout actually loads and in what order. Include inherited or ignored
scoped paths when the harness names them. Record per surface the harness, scope, arrival channel,
what survives a compact and the verified channel budget with its unit and source. Mark what you
cannot verify as unavailable. Read the CodeScout project map from `workspace(action="status")`.
Inspect the deployed initialization payload or the matching renderer for `server_instructions`.
A section printed by `workspace` measures that tool response. Check the initializer separately to
establish whether the same section is persistent.

Read the relevant guides with `get_guide` and box readmes with `codescout box <address>`. Use D13's
inventory to pick public project topics, then read each with the memory tool. Record paths,
headings and counts for private local surfaces. Keep their contents out of the sweep entry.

## Look for five kinds of drift

| Finding | Evidence and proposal |
|---|---|
| Duplicate rule | Cite the corresponding lines or headings and compare their audience and prerequisites. Keep the rule on the surface that reaches its reader before the relevant step and survives compaction when needed. Preserve necessary coverage for each harness. Search for citations to each old heading first and keep a one-line pointer where scripts, tests or docs cite it. |
| Stale pointer | Read both the promise and the target. Cite the pointer and the missing heading or rule. Propose the observed destination or removal of the pointer when the instruction was retired. |
| Channel overflow | Cite the intended automatic channel, its current cap and unit, and the renderer or payload showing what fits or is trimmed. If comparing a custom section to the remaining space, account for the static prefix in the same unit. Propose a short pointer and put supporting detail in the appropriate guide or memory. |
| Budget ratchet | Find the explicitly ratcheted limit and the commit that reduced its source. Measure that source before and after the commit in the same unit, and check the limit before and after. Propose a lower limit only when the ratchet rule calls for it. |
| Generic rule in a project file | Explain which parts hold across projects and cite the recurring evidence. Propose the tool's on-demand guide as the canonical location for the generic rule. Keep the project-specific values with their project. |

Use high confidence for a verified missing heading or overflow and low confidence for transfer or overlap.
Use file bytes only for a budget over that file. For a character cap, check the exact rendered
string and its counting rule. Record an unavailable measurement when you cannot reproduce the
payload. A shortened output does not establish the size of the full payload.

## Gate and apply

Use an individual decision for each finding. Present the declared and observed evidence, scope,
confidence and proposed edit location. Mark a dirty surface or one with an active editor as
deferred until the editor confirms the current revision. Recheck the evidence before applying
an approved edit. If it changed after approval, return the revised finding to the gate.

Apply in Phase 5 through the surface owner's normal edit path. Use the librarian for managed
documents and the memory tool for topics. Use the repository's edit workflow for regular
instructions. An external or local-only surface goes back to its owner. Commit approved tracked
changes by exact name. Log the surfaces covered, unavailable channels and per-finding decisions
in the sweep entry. Keep D14 in individual mode and add its row from the template when an older trust table lacks it.
