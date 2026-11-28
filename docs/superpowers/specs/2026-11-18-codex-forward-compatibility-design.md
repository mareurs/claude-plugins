---
id: '3554963c3e08442d'
kind: spec
status: done
title: Codex wake — forward compatibility without an exact-version ceiling
tags:
- codex
- background-wake
- compatibility
---

# Codex wake forward compatibility

## Intent

The user requested raising the version restriction because compatible users are left without usable wake behavior after Codex updates. Closed CLI/daemon version allowlists currently reject versions such as0.167.1 and0.169.0 before checking the existing protocol/profile proof. Successful Session Bridge asks are useful transport evidence but do not establish background-wake callback preservation.

## Approaches

1. Extend the exact allowlist through0.169.0. Smallest textual change, but every later update can reproduce the same avoidable outage and prereleases remain blocked.
2. Remove the upper ceiling while retaining explicit protocol/profile evidence and minimum feature versions. Recommended engineering choice: updates can work without a plugin release; malformed versions and real capability/identity mismatches remain rejected.

The user explicitly selected: “Da, fără plafon pentru versiunile mai noi.” The policy below is approved. Implementation will run inline in the existing session; independent final review follows.

## Proposed policy and acceptance criteria

- AC1: Accept valid SemVer Codex hook versions at or above0.165.0 and daemon versions at or above0.160.0, with no upper ceiling. Valid newer prereleases/build identifiers are supported; minimum-version prereleases sort before the stable minimum. Invalid, missing and non-leading version tokens remain rejected.
- AC2: The shared daemon userAgent parser remains independent of the first client's originator and retains strict token boundaries. Exact configured daemon version must match the actual initialized daemon version; this is independent of the removed bundled-version allowlist.
- AC3: Explicit adapter enablement, v1 selection, per-profile callbackPreserved=true and subscription=resume-loaded remain required. Canonical profile ownership, endpoint hostInstanceId/runtimeGeneration, exact loaded thread, event correlation and root-only intake remain enforced. No automatic enabling or config migration is included.
- AC4: Bundled codexDaemonEvidence remains a historical exact-version lookup. For accepted newer versions without bundled measurement, capability returns evidenceRef=null and an honest reason based on the profile's configured callback proof. No historical0.167 evidence is relabeled as0.169 evidence.
- AC5: Native hook structural/context validation remains. Claude compatibility policy, other host adapters, native approval behavior and the stock0.169 metadata repair are unchanged.
- AC6: Tests pin newer stable/patch/prerelease versions, version floors, malformed tokens, unknown-version missing proof and mismatched identities. Preserve archived measured evidence and document the new policy. Run focused and complete wake suites and repository tests; report unrelated failures by name. Review load-bearing guards with actually applied mutations.

## Delivery scope

Implement the compatibility change in the companion source and its tests/docs, preserving the earlier issue14 parser repair and unrelated dirty work. No version bump is done inline. Any plugin release must use scripts/release.sh. Configuration changes, if later requested, must cover all configured profiles; this change requires none. Distinguish local source/candidate validation from an installed-profile rollout.

## Implementation — 2026-11-18

Implemented and reviewed locally. Spec-drift verdict recorded:24 implemented,0 missing,0 divergent for this approved source scope. Final focused64/64 and sequential complete wake231/231. The full default-environment repository command remains red only in the unchanged SDD outside-repo fixture; isolated temporary-root rerun37/37. Native0.169 accepts the new policy but two callback probes failed secondary attachment, so no new native callback evidence or automatic enabling is claimed. No release or installed-profile rollout.

Verification, review closure and rulings: ../../evidence/2026-11-18-codex-forward-compatibility.md (f755dbdb21179631).

## Events

### verdict — 2026-11-18T14:23:28Z — unknown
<!-- event {"id":"01M7QGN3KYB2HDA5QQ2Q6JVMM3","kind":"verdict","created_at_ms":1795011808894,"author":null,"parent":"01M7QEC8WPCSE5WM620PJJ8D77"} -->

```event-payload
{
  "outcome": "confirmed",
  "gate": "go",
  "implemented": 24,
  "missing": 0,
  "divergent": 0,
  "criteria": [
    {
      "text": "Accept valid SemVer Codex hook versions at or above0.165.0, with no upper ceiling.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/compatibility.mjs:33; final focused64/64"
    },
    {
      "text": "Accept valid SemVer daemon versions at or above0.160.0, with no upper ceiling.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/compatibility.mjs:31; final wake231/231"
    },
    {
      "text": "Valid newer prereleases/build identifiers are supported; minimum-version prereleases sort before the stable minimum.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/compatibility.mjs:19; exact patch-component mutation61/3 after coverage fix"
    },
    {
      "text": "Invalid, missing and non-leading version tokens remain rejected.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/compatibility.mjs:12 and :36; malformed-version tests"
    },
    {
      "text": "The shared daemon userAgent parser remains independent of the first client's originator and retains strict token boundaries.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/compatibility.mjs:36; adapter/probe originator tests"
    },
    {
      "text": "Exact configured daemon version must match the actual initialized daemon version.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/adapters/codex.mjs:24"
    },
    {
      "text": "Explicit adapter enablement and v1 selection remain required.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/adapters/codex.mjs:16; intake.mjs:41; exact enablement mutations each62/2"
    },
    {
      "text": "Per-profile callbackPreserved=true remains required.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/adapters/codex.mjs:19; newer false-callback regression"
    },
    {
      "text": "Subscription=resume-loaded remains required.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/adapters/codex.mjs:19; newer wrong-subscription regression"
    },
    {
      "text": "Canonical profile ownership remains enforced.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/adapters/codex.mjs:23; newer profile regression"
    },
    {
      "text": "Endpoint hostInstanceId/runtimeGeneration remain enforced.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/adapters/codex.mjs:21; independent generation mutations killed"
    },
    {
      "text": "Exact loaded thread remains enforced.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/adapters/codex.mjs:35"
    },
    {
      "text": "Event correlation remains enforced.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/adapters/codex.mjs:67"
    },
    {
      "text": "Root-only intake remains enforced.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/intake.mjs:42; old/new child regressions"
    },
    {
      "text": "No automatic enabling or config migration is included.",
      "status": "implemented",
      "evidence": "Scoped delta contains no config writes; owned native scratch only; evidence rollout.source_only=true"
    },
    {
      "text": "Bundled codexDaemonEvidence remains a historical exact-version lookup.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/compatibility.mjs:4"
    },
    {
      "text": "For accepted newer versions without bundled measurement, capability returns evidenceRef=null and an honest reason based on the profile's configured callback proof.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/adapters/codex.mjs:26; actual0.169 native capability observed"
    },
    {
      "text": "No historical0.167 evidence is relabeled as0.169 evidence.",
      "status": "implemented",
      "evidence": "Historical evidence files match saved baseline; compatibility.mjs:4 retains exact refs"
    },
    {
      "text": "Native hook structural/context validation remains.",
      "status": "implemented",
      "evidence": "codescout-companion/background-wake/intake.mjs:42; exact context deletion62/2 after coverage fix"
    },
    {
      "text": "Claude compatibility policy, other host adapters, native approval behavior and the stock0.169 metadata repair are unchanged.",
      "status": "implemented",
      "evidence": "Scoped delta+baseline integrity; intake.mjs:40 preserves Claude2.1.312; complete wake231/231"
    },
    {
      "text": "Tests pin newer stable/patch/prerelease versions, version floors, malformed tokens, unknown-version missing proof and mismatched identities.",
      "status": "implemented",
      "evidence": "compatibility.test.mjs:5; codex-version.test.mjs:30; codex-compatibility.test.mjs:11; final focused64/64"
    },
    {
      "text": "Preserve archived measured evidence and document the new policy.",
      "status": "implemented",
      "evidence": "docs/background-wake.md:21; :76; :145; historical JSON unchanged"
    },
    {
      "text": "Run focused and complete wake suites and repository tests; report unrelated failures by name.",
      "status": "implemented",
      "evidence": "Focused64/64; sequential wake231/231; run-all exit1 only sdd/hooks/lib.test.mjs, isolated TMPDIR run37/37; reportf755dbdb21179631"
    },
    {
      "text": "Review load-bearing guards with actually applied mutations.",
      "status": "implemented",
      "evidence": "Independent17 distinct candidates13 killed/4 survived; four exact survivors reapplied and killed after tests; saved review and closure evidence"
    }
  ],
  "scope": "Local source policy; native0.169 callbacks and installed rollout are not certified. Default full repo run remains red in named unchanged SDD fixture."
}
```
