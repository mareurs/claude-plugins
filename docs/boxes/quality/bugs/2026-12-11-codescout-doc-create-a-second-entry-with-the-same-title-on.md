---
kind: entry
status: fixed
title: 'codescout doc create: a second entry with the same title on the same UTC day is refused with path exists, also after the first is closed dropped'
closed: 2026-12-27
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 open created codescout:d10869c4-fb1b-4592-8bd2-197aa058f794'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

**Where:** the codescout binary (0.15.0), `doc create` of an entry of a `key_style: dated` collection. Seen through `codescout-companion/skills/box-layout/layout-box/scripts/record.py`.

**What happens:** the key and the file name of an entry are the UTC date plus a slug of its title. A second entry with the same title on the same UTC day asks for the same path, and the binary refuses it: `NOT DONE — codescout failed: path exists: docs/boxes/codescout/layout/2026-12-11-e-layout-note-bugs-bugs.md; give another title, or update the entry that is there`. The first entry may be `dropped` or `mined`: closing it leaves the file in place, so the refusal stays. `codescout call doc --schema` has no `key` parameter on `create`, so a caller cannot ask for another key. The scratch verbs of the binary do add a suffix (`no free key after …`, `scratch.rs`), so a suffix exists in another path.

**Effect on the plugin:** `record.py` skips any row whose title was filed today (any status), so a `reopen` of a rejected layout note on the UTC day of its rejection files no new row. A reopen on a later day files its row. `references/execute.md` states this. A change of `record.py` to skip only open entries was tried on 2026-12-11: the fake in `test_record.py` passed, the real binary refused (`docs/sdd/2026-12-11-record-skips-only-open-entries/task-1-report.md`). It was dropped.

**Fix, in the codescout repo:** let `doc create` of a dated collection add a numeric suffix to the key when the path is taken (as the scratch verbs do), or accept a `key`. Then `record.py` can skip only non-terminal entries, and the limit goes.

**Not filed in the codescout repo:** this entry lives in the plugin repo; the operator decides when to carry it over.

## Now

Reproduced on 2026-12-19 with Codescout 0.15.0 and an isolated Git repository using the shipped layout-box template. Two identical doc create calls were made against codescout/layout. The first wrote the dated key, and the second exited 1 with path exists for that same file. The upstream merge 89121f28c carried the handle hint only. The companion same-day deduplication remains necessary with this binary.

## Fix provenance

- **SHA:** 6c3255bf (main)
- **patch-id:** dd7b623033c5b27dfe34a9d766fb2ce4bc59a422

## Closed

codescout takes a key for a new entry since 2026-12-20: `extra.fixed_stem` of `doc create`. `record.py` uses it: a `dropped` entry of the same title and day no longer blocks, and the new row gets the next free key (`-2`). An open or `mined` one still blocks, so a repeated `record` files nothing twice. Checked with the real binary in `layout-fixture.test.sh`. `doc create` without a key still refuses a second entry of one title and day, which its own tests ask for. A box made before codescout-companion 1.30.2 keeps its old copy of `record.py`.
