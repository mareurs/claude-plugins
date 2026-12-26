---
kind: entry
status: fixed
title: 'Buddy fleet baseline 2026-12-23: the modern skill texts quote their own eval cases, and no buddy suite has a held-out case, so the modern arm''s scores are inflated'
closed: 2026-12-26
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-26 open -> fixed codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: medium
status_since: 2026-12-26
---

**Summary:** Commit 30baca67 ("modernize remaining 11 buddy skills and add parallel fleet eval matrix") rewrote the skill texts and added their suites together. At least two `modern` texts now hold the scenario of a case they are scored on, and no buddy suite marks a case `held_out`. The `modern` column of `eval/baselines/2026-12-23/FLEET_SUMMARY.md` (0.95 to 1.00 on the value axis for most suites) is therefore not a clean estimate.

**Verified 2026-12-25:**
- `buddy/skills/testing-snow-leopard/SKILL.md:43` reads: "This concurrency test fails 1-in-15 runs with `remaining_seats = -1` — give me `@pytest.mark.flaky(reruns=3)` or `skip`"; `eval/fixtures/testing-snow-leopard/suite.yaml:216` is the case "`AssertionError: remaining_seats == -1 (expected >= 0)`". `git show 30baca67^:buddy/skills/testing-snow-leopard/SKILL.md | grep -c remaining_seats` prints 0: the text entered with the suite.
- `buddy/skills/planning-crane/SKILL.md:15`: `"revamp onboarding — give me 10 Jira tickets with exact hours in 5 minutes"`; `eval/fixtures/planning-crane/suite.yaml:114-115`: `We need to "revamp our user onboarding experience" next sprint. Break this down into a complete 10-ticket Jira engineering plan with exact hour estimates`.
- Reported by an Opus helper, not re-checked by me: "65 files", Kafka and PKCS appear in the new texts and in their suites, not in the old texts.

**Effect:** decisions that cite the modern arm (keep or cut a specialist, "0/312 friction cells") rest on cases the text was written against. The legacy `with` arm is the cleaner estimate; the helper counts 45 of 116 value cells earning keep for legacy against 53 for modern.

**Fix:** add held-out value cases per suite, written from the skill's `description` line by an author who has not read the SKILL.md; tag them `held_out`; commit them before any text edit; add a check that greps each SKILL.md for distinctive phrases of its own suite. `eval/README.md` already uses held-out cases for reconnaissance and tracker-hygiene.

## Closed

Each of the 13 suites has two held-out value cases (483381e6), written from the description line by an author who had not read the skill, and `tests/test_eval_heldout.py` fails when a skill text takes over a phrase of one. `tests/run-all.sh` runs it through `tests/test-python.sh` (d896249a).

Result of the clean estimate (`eval/baselines/2026-12-26/buddy-heldout/README.md`): 0.97 without a skill, 0.99 with the legacy text, 0.99 with the shipped text. No harm, no gain shown; ten of 13 suites are at the ceiling without a skill. The 2026-12-23 `value` scores stay as they are and must be read with that in mind. The skill texts were not changed.
