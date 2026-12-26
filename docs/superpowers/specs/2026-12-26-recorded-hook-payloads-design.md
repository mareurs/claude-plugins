# Recorded hook payloads: the hooks are tested on what Claude Code sends

Date: 2026-12-26. Size: small. The operator approved the approach and the design ("ok, go"); the choices marked *(call)* are the builder's.

## Intent

An update of Claude Code must not stop a hook in silence. Buddy's mood signals never fired: the code read `tool_output` and `tool_error`, which Claude Code does not send, and every test passed on payloads written by hand (`docs/boxes/quality/bugs/2026-12-26-buddy-the-mood-signals-and-the-buffered-output-hint-cannot.md`). Recordings age as well: the older sets are of 2.1.311 to 2.1.318, and the five of buddy name no version.

## What is built

1. **A recorder**, `scripts/record-hook-payloads.py`: one headless Haiku session in a throwaway repository, at most 0.25 USD, with a hook on every event that writes its stdin to a log. It keeps one payload per case, without paths, ids or names of this machine, in `tests/fixtures/claude-code-payloads/`, with the Claude Code version. A case that is missing means nothing is written.
2. **Tests start from recordings.** The tests of buddy's PostToolUse and of the wake hook read these files. A second test compares names, for buddy, the companion, sdd and session-bridge: a top-level field that a registered command hook reads must be in a recording of an event the hook is registered for, or on a short list of fields of other hosts, each with its reason.
3. **A notice**, printed by `tests/run-all.sh`: recorded on X, installed is Y, run this. It never fails the run. *(call)* It prints only when the recordings are also at least 14 days old: Claude Code went from 2.1.318 to 2.1.358 in 51 days, and a line that is always there is not read.
4. **A comparison at each recording**: the fields that are gone, changed in type, or new. *(call)* Which hook reads a lost field is the answer of the test in 2, so the recorder runs the same function and names the hooks.

5. **What a mod sees** (added 2026-12-27). The guards of the companion's mod (`hooks/register.ts`) get objects, not a hook payload. A second plugin of the same session, a mod, records each call and result, and the answers of `$` that the companion's mod reads. `hooks/core/mod-input.test.mjs` holds the two views against each other: from the mod's view of a call, `hooks/core/mod-input.mjs` must build what the command hook got. The mod's own tests compare the redirect's answer for Read with the recorded native record, and for Write, Edit and Bash the fields and their types. The forms of a `read_file` reply (whole, head, outline, cut range, refusal, markdown) are recorded as well, and `hooks/core/read-reply.mjs` takes the file out of them. *(call)* Of an agent and of the session only the fields that the mod reads are kept: the others come and go between two runs.

## Approaches

- **Payloads recorded by a paid run on demand** (picked): the real host writes them; measured 0.007 to 0.010 USD and 16 seconds.
- **The shapes logged by the live hooks of every session**: free, but each call pays for it, and what it stores comes from the operator's work.
- **A scripted stand-in for the model service**: free and exact, but it is a second protocol to keep up to date.

## Not covered

- Codex, OpenCode and the other hosts.
- A false sentence in a text. `scripts/check-codescout-surface.py` finds calls that do not exist; a wrong claim about behaviour needs a test that runs the claim.
- Grep and Glob of the mod's redirect: the recorded build offers neither tool, so their answers are still held against records written by hand.
- PreCompact: a headless run of this length does not compact.
- The texts inside a codescout answer: they are codescout's contract, not Claude Code's.
