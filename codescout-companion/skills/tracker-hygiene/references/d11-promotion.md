# D11 promotion-pointer drift

Read this when D11 fires or an active entry claims a promoted status: the three verdicts and the rules for reading the target.

**D11 promotion-pointer drift — check the target, never the entry.** A promotion claim is
the one tracker field whose truth lives entirely outside the tracker, so
`Status: promoted-to-permanent-docs` reads identical whether the text landed or not. Unlike
D10 this runs **every sweep**: D10 fires at ≥21 days idle, which is archive time, and a
lesson that failed to land is needed long before then.

**Scope to ACTIVE entries.** A stale pointer inside `docs/trackers/archive/**` is the
historical record, not drift — the same rule `audit_doc_refs`' `archive_drop` already
applies. Rewriting one falsifies the record to
satisfy a linter meant to ignore it.

**A claim is what the entry says, in any line.** Some repositories write it in prose, for example
`**Promote-when:** REACHED, written to memory gotchas`, and have no `Promoted-to:` field at all.
Find the candidates in the flat trackers (never `docs/boxes/`); a negation ("not promoted") is no claim:

```bash
git grep -nEi '\*\*promoted[- ]to:|^[^|]*promoted into|^[-* ]*\*\*(status|promote[a-z-]*).*(promoted|reached|written to|fired|landed)' -- docs/trackers ':!docs/trackers/archive'
```

Read each active entry that has a hit to its end. The sweep entry says how many active entries
there are, how many you read, how many carry `Promoted-to:` and how many claim a promotion in prose: a zero with no
field and no count says nothing.

**Three verdicts, because "fix the link" gets two of them wrong.**

- **repoint** — the rule survived a refactor at a new location. Rewrite the pointer.
- **absorbed** — the rule was generalized into a broader one. The pointer becomes a pointer
  to the general rule *plus* a note that this entry was one of its inputs. This is the
  verdict distillation actually produces, and the one a naive link-fixer silently converts
  into `repoint`, losing the fact that a specific lesson became a general rule.
- **retire** — the rule was dropped because it no longer applies. The promotion is void, and
  recording *that* is the fix: a fact about the lesson's lifetime, not an error to erase.

**Never resolve a D11 by editing the `Status:` down.** The finding is that a lesson is not
where it was said to be; the fix is to put it there. Downgrading makes the sweep green and
leaves the lesson absent.

**Three rules for reading the target, each earned from a measured miss:**

1. **Name every instance of the target, not the target's type.** An audit that wrote *"the
   user's global CLAUDE.md"* — singular — promoted into one file of three, on a machine
   running three Claude Code profiles. Enumerate the instances and compare them; files that
   should be identical have a checksum.
2. **For an installed artifact the target is the SERVING copy, not the repo source.**
   Measured 2026-08-20: three rules promoted into a plugin skill were byte-identical across
   all three profile caches *and* stale against source, because the commit never bumped the
   version the cache is keyed on. Comparing the copies to each other reads green there; only
   comparing each copy to the claim catches it. The session that made the edit is the least
   representative observer, being the only one reading the write-side copy.
3. **Prefer a back-citation to a verbatim quote.** A quote goes red when the promoted rule is
   legitimately reworded — a false positive produced by the promotion working as intended.
   The durable anchor is the promoted text citing its own entry id — *"(`codescout:R-1` + `codescout:R-7`.)"* — which survives every rewrite,
   so verification is a `grep` for the id.

Evidence base: **HY-11** in codescout's hygiene log — the spec,
the three verdicts, and why the graph route is unavailable (edges are artifact-grain,
promotions are entry-grain). Prerequisite shipped alongside: a `**Promoted-to:**` field in
the wins block of codescout's session-log template, because a detector cannot check a pointer
that was never written. Also `docs/issues/2026-08-19-no-check-detects-a-fired-unharvested-promote-when.md`
(re-opened at n=2) and `prompt-surface-compaction-session-log:F-9`.
