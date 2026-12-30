---
kind: entry
status: fixed
title: 'matrix.py run and fleet reuse a saved answer when the prompt of its case changed: the resume key holds the case id, not its text'
claimed_by: 9bb52739
closed: 2026-12-30
created: 2026-12-30
entry_kind: bug
log:
- '2026-12-30 open created codescout:af7adc01-2183-433d-8d73-217068018853'
- '2026-12-30 edited:claimed_by codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
- '2026-12-30 open -> fixed codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
severity: medium
status_since: 2026-12-30
---

**Symptom:** after an edit of a case in `suite.yaml`, a run with the same `--run-dir` and the same arms makes no new call. `SUMMARY.md` then shows the scores of the old prompt, and nothing says so.

**Reproduction (2026-12-30, 0 USD):** take a finished run folder, change every `user_message` in a copy of the suite, run again with `--max-usd 0.01`: `Candidate matrix: 0 new calls (8 cached)`, `Grading matrix: 0 new responses to grade`, exit 0. Control: change the case ids too, and it wants 8 new calls and stops at the cap.

**Root cause:** `eval/scripts/matrix.py`, `cmd_run`: `done_run_keys` is (arm, payload_sha256, model_label, case_id, rep), and `done_grade_keys` adds only the judges. The text of the case and its rubric are in neither. `fleet` builds the same keys (read in the code, not run). So an edited rubric is not graded again either (read in the code, not run).

**Way round it:** a new `--run-dir` after any edit of the suite, as the dated folders in `eval/README.md` give for a run on another day.

**Fix, proposed:** store a hash of `user_message` in each row of `runs.jsonl` and a hash of the rubric in each row of `grades.jsonl`, and put them in the keys. A row without the hash is an old row: treat it as not matching, or say how many were taken unchecked.

## Closed

Fixed in 15c38aaf, c7084c0c, and ba3de988 (merged into main). eval/scripts/matrix.py stores case_sha256 in runs.jsonl and both case_sha256 and rubric_sha256 in grades.jsonl, includes them in cmd_run and cmd_fleet resume keys (re-grading cached candidate answers when only the rubric changes and skipping unhashed rows on resume), and restricts generate_report to one revision per case across arms.
