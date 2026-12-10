# The box tool in codescout-companion: build design

Date: 2026-11-30. Status: approved choices of the operator, not yet planned. Measurements and the tool's contract: `2026-11-30-box-tool-for-code-mode-design.md` (the spec). The lab source is `2026-11-30-box-tool-for-code-mode-cbox.register.ts.txt`.

## Intent

An agent in Code Mode answers a question about box entries in 2 requests, not 4 to 6. The spec measured this with a hand-written brief. This work ships the tool and carries the brief without a hand-written prompt.

## Goals, non-goals

- Goal: the tool `box` (arguments and result as in the spec) ships inside `codescout-companion`, with no hard-coded path.
- Goal: the brief reaches every subagent through `agent.spawn`, and a measurement with a neutral prompt says whether it works.
- Non-goal: a CLI subcommand of codescout (the spec's decision 2, variant B).
- Non-goal: a change of the SubagentStart pointer before step 3 is measured.
- Anti-goal: a second way to read boxes next to `codescout box`. The tool is read only; `codescout box add` stays the one way to write.

## Approaches

- Packaging. Chosen: a new file `codescout-companion/hooks/box-tool.ts`, imported by `register.ts`. Rejected: a separate mod `cbox/` (a second install and a second delivery method, which costs IRON LAW rule 1).
- Carrier. Chosen: `agent.spawn` first. Rejected for now: a line in the SubagentStart pointer (it uses the 5000 B cap; the payload is 3336 B today). It becomes the carrier only if step 3 shows that `agent.spawn` does not hold.

## Steps, in this order

1. **The tool.** Register `box` on `session.start`, answer it on `tool.run`. Resolve the codescout binary without the hash: try `$.mcp.call('codescout', 'run_command', …)` first; if it buffers a long `--json` output, glob `~/.cache/codescout/self-bin/*/codescout` and take the newest. Either way: no hash in the source. Frontmatter reads stay in the tool, 80 entries at most. A failure returns an error string and never throws into the guards.
2. **The brief.** One `agent.spawn` hook adds one block to the subagent prompt: the name `tools.mcp__cbox__box`, the call shape, one line on when to use it, one line on when not (`grep` for counting text in files). The block is added only when the tool is registered.
3. **The measurement.** B1 to B4 of the spec, neutral prompt, n=5, Haiku and Sonnet. File the result in the box `knowledge/codemode`. Then decide the carrier.

## Constraints

- Tests: `codescout-companion/tests/companion-mod.test.ts` pins a mod's behaviour; a new case covers the tool, the spawn block and the failure path. A bug found on the way gets a test.
- Agent-facing text states the present only (no history), and stays short (IRON LAW rule 4).
- Release goes through `scripts/release.sh`, with `NO_PUSH=1` unless the operator asks for the push. A mod change is live at once; a skill change is not.

## Left to the builder

The exact words of the brief block (keep the spec's three parts); the name of the helper functions; whether the lookup of the binary is cached per session.
