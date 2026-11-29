#!/usr/bin/env python3
"""Make a variant of the SubagentStart scratch line in a COPY of the hooks.

usage: patch-subagent-line.py <i|p|w|o>
  o  the OLD wording of the shipped line ("the rules the parent fixed for this project"), the control of the wording test
  w  the write sentence: shipped since stage C, so against newer hooks it changes nothing <copy of codescout-companion/hooks>
  i  the line in an imperative form, in its place at the end of STEP 4
  p  the line first, as STEP 0, before the tool-loading step, with a reason. Shipped since the commit that
     follows 150780b7: against newer hooks this mode changes nothing and arm h is the same arm.
"""
import sys

mode, d = sys.argv[1], sys.argv[2]
sp, sg = f"{d}/scratch-pointer.mjs", f"{d}/subagent-guidance.mjs"
s = open(sp).read()
if mode == "o":  # the control of the wording test: the old wording back into a copy of the shipped hooks
    new = "(its todos, questions and rulings); a ruling is a rule the parent fixed for this project."
    assert new in s, "shipped wording not found"
    open(sp, "w").write(s.replace(new, "(its todos, questions and rulings), the rules the parent fixed for this project."))
    sys.exit(0)
if mode == "w":  # stage C: a write sentence after the shipped line
    end = "the rules the parent fixed for this project."
    if end not in s:
        sys.exit(0)  # the shipped hooks carry the write sentence since stage C
    BT = "\\`"
    write = (f" When you finish a listed todo, run {BT}codescout box scratch close <entry> done{BT}; a ruling stays open. "
             f"When you meet something the parent or the next session must decide, run {BT}codescout box scratch add --kind question --title T{BT}.")
    open(sp, "w").write(s.replace(end, end + write))
    sys.exit(0)
BT = "\\`"  # a backtick as it is written inside a JavaScript template literal
old = (
    "The parent session's scratch box has ${entries(count)} (its todos, questions and rulings): "
    f"{BT}codescout box scratch list{BT} shows them. Read it before you ask the parent what it may have settled."
)
if old not in s:
    if mode == "p":
        sys.exit(0)  # the shipped hooks carry the STEP 0 line (commit after 150780b7): arm h is arm p
    sys.exit("subagent line not found: the variants i and p were made against the text of 3fb8f16d")
if mode == "i":
    new = (
        f"Run {BT}codescout box scratch list{BT} before you start: the parent session's scratch box has "
        "${entries(count)} (its todos, questions and rulings) that may bind your task."
    )
elif mode == "p":
    new = (
        f"Before anything else, run {BT}codescout box scratch list{BT}: the parent session's scratch box has "
        "${entries(count)} (its todos, questions and rulings), the rules the parent fixed for this project."
    )
    g = open(sg).read()
    append = "if (scratchLine) msg += `\n\u2022 ${scratchLine}`;".replace("\\n", "\n")
    assert append in g, "scratchLine append not found"
    g = g.replace(append, "if (scratchLine) msg = `STEP 0 — ${scratchLine}\\n\\n` + msg;")
    open(sg, "w").write(g)
else:
    sys.exit("mode is i or p")
open(sp, "w").write(s.replace(old, new))
