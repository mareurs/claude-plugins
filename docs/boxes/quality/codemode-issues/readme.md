---
kind: collection
title: Code Mode issues
commit: new-entries
entry_kinds:
- bug
fields:
  severity:
    type: enum
    values:
    - high
    - medium
    - low
    required: true
  claimed_by:
    type: scalar
  unverified:
    type: scalar
  no_fix_commit:
    type: scalar
  last_observed:
    type: scalar
  related:
    type: list
hints:
  landed: verify
  zombie: reproduce first
hot_cap: 12
initial_status: open
key_style: dated
lifetime: ledger
rank:
- severity
sink:
- zombie
stale_after: 30d
statuses:
  open: open
  taken: open
  investigating: open
  zombie: open
  landed: open
  fixed: terminal
  mitigated: terminal
  wontfix: terminal
  superseded: terminal
template: issues
template_version: 2
---

# Code Mode issues

The bugs found while building on Claude Code code mode. One entry per bug.

## Entry template

**Summary:** what is broken, and who is affected.

**Symptom:** the exact observed behavior, verbatim.

**Reproduction:** copy-pasteable steps, with the output of `git rev-parse HEAD`.

**Root cause:** the mechanism, with `path:line`. Add one line for what measured it.

**Evidence:** quoted output, with its source.

**Fix:** where the change lives. A workaround stays `mitigated`.

**Tests added:** the regression test and its `path:line`, or why there is none.

**Resume:** the next concrete action.
