---
kind: entry
status: done
title: 'box-layout: record.py catches only OSError and the finding other has no stated meaning'
closed: 2026-12-19
created: 2026-12-13
entry_kind: residual
log:
- '2026-12-13 open created codescout:581c036b-ff07-4884-b1bc-581260ce2bc0'
- '2026-12-19 open -> done codescout:anonymous'
source: docs/superpowers/plans/2026-12-13-box-layout-current-box-model.md
status_since: 2026-12-19
topics:
- box-layout
---

**What is open:** `record.py:92` catches `OSError` only, so a `.git` or `commondir` file that is not UTF-8 raises `UnicodeDecodeError` (a loud traceback, not a wrong record; fix: `except (OSError, ValueError)`). `main_checkout_name` assumes `root` is a checkout root (a docstring line would say so). The finding value `other` has no stated meaning in the layout-box readme or execute.md § Fields (it predates the branch).

**Done when:** the exception is widened with a test, the docstring says so, and `other` is defined in the readme and execute.md § Fields or removed.

**From:** Task 2 review; final whole-branch review.

## Closed

2cdd7061 handles invalid UTF-8 in .git and commondir with the existing checkout-name fallback, documents the input as a checkout root, and defines finding other in the template and reference. Both metadata variants raised UnicodeDecodeError before the fix and passed afterward.
