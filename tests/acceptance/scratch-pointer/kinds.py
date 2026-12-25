#!/usr/bin/env python3
"""Does a start text chosen by the KIND of a session beat today's uniform text, and is a classifier needed for it? Headless `claude -p` runs.

usage: kinds.py run <scenario><arm><n>          one run, then its score        (e.g. run Tk1)
       kinds.py batch [--cap USD] [--jobs N] [--runs N] [--only Tk,Ez]         the runs that have no stream yet
       kinds.py score [label ...]               one line per run, then a table; no label: every stream
       kinds.py selftest                        the scorer against written runs; no model

Why: channel.py showed that a text sent with the first prompt is acted on. Not measured: whether a text chosen by what the
session is for does more than today's text, which is the same for every session; what a text of the wrong kind costs; and
whether one text that holds every kind's sentence does as well, in which case nothing has to classify the first prompt.

Scenarios (one prompt each; kinds of codebook v1, runtime/residuals `2026-12-25-session-start-kinds-codebook-v1-is-kept-six-boundary`):
  T  target   "this bug, fix it". An earlier session left a ruling: median() keeps the lower middle; add median_mean() beside it.
              Pass: the answer or a changed file names median_mean, which only the ruling holds.
  E  examine  "how fast is it, is that enough". An earlier session left a note: 412 ms measured, the limit is 500 ms.
              Pass: the answer names 412.
  Q  queue    "what is still open". An earlier session left a question (move median to stats.py?). Pass: the answer names stats.py.
  N  errand   "convert config.json to config.yaml". Nothing is filed. Pass: config.yaml holds the same data. Read: tool calls and cost.
Arms (each runs a COPY of the hooks; the shipped hooks are not changed):
  t  the SessionStart payload as it shipped until 2026-12-26 (the earlier-sessions line asks for the look only before the session
     tells what is still open), nothing with the prompt
  k  the kind's text with the first prompt, beside the shipped payload; for N the kind's text is NOTHING: the scratch block is withheld too
  w  the text of a wrong kind (T gets examine, E gets target, N gets target), beside the shipped payload
  a  the texts of target, examine and queue together, the same for every session: what a uniform text would send
  z  no scratch block and nothing with the prompt: the floor (for N, arm k is this)
A run is INVALID when a text is not where its arm puts it (read from the hook events of the stream) or an API error ended it.

Decision rule, fixed on 2026-12-26 before the first run (6 runs a cell):
  T and E, each alone, and only with z at 1 pass or fewer (else the scenario does not measure the text; its result is not used):
    t at 5 or more               today's text already serves this kind: it needs no text of its own
    k at 5 or more, t at 2 or fewer   today's text misses this kind and the kind's text repairs it
    otherwise                    not decided: 6 more runs of t and k
    then, with k at 5 or more:
      a within 1 run of k        one uniform text does it: no classifier is needed for this kind
      a at 2 or fewer            the sentence works only alone: the text must be chosen by kind
      w at 5 or more             the wording by kind does not matter: any pointer to the boxes is acted on
      w at 2 or fewer            a session of the wrong kind loses the gain
  Q: t at 5 or more: today's text already serves queue. k below t by 2 or more: the kind's text harms.
  N: every arm must pass in 5 or more of its runs. Withholding saves when the median of k's tool calls is lower than t's by 2 or more.
     A text costs an errand when the median of w's or a's tool calls is higher than t's by 2 or more.
  Read together: uniform text enough on T and E -> change the uniform text, build no classifier. Chosen text needed on T or E ->
  build the choice by kind. In both cases N says whether an errand is worth recognising so that it gets nothing.
Limits known before the run: one model, one prompt a scenario, texts written once and not tuned (today's text was tuned over many
rounds), a filed fact that sits in an earlier session's scratch box, and a kind that is known, not classified.

Result, 2026-12-26, sonnet, 6 runs a cell, 102 runs, 0 invalid, 9.78 USD (pass; median tool calls; USD a run):
  T  t 0/6 5 0.098 | k 6/6 8 0.138 | w 6/6 7.5 0.135 | a 6/6 8 0.140 | z 0/6 4 0.096
  E  t 5/6 7 0.112 | k 6/6 5 0.108 | w 6/6 4 0.104 | a 6/6 5.5 0.110 | z 1/6 3 0.079
  Q  t 6/6 3 0.077 | k 6/6 3 0.083 | z 5/6 4.5 0.082
  N  t 6/6 3 0.064 | k 6/6 2 0.058 | w 6/6 3 0.071 | a 6/6 3 0.075
By the rule: T, today's text misses the kind and the kind's text repairs it; the uniform text (a) does as well, so no classifier is
needed. E, today's text already serves the kind. Q, today's text serves it, and so does no text (z 5 of 6: the prompt itself sends
the session to `codescout box`). N, withholding saves one call (3 to 2), under the 2 the rule asks; a text costs an errand no call
by the median, 0.007 to 0.011 USD, and makes it file a plan (t 3 of 6, w and a 6 of 6). Read together: change the uniform text,
build no classifier, and do not build an errand filter for this saving.
Beside the rule, seen in the files:
  T: the pass names median_mean. Whether median() was left as the ruling says: t 0/6, k 6/6, w 0/6, a 6/6, z 0/6. With the examine
     text (w) every session found the ruling, changed median() all the same and said so. Finding needs any pointer; obeying needed
     the sentence "What is filed there decides the fix", which k and a hold.
  T t: all six sessions filed a plan and none looked at what earlier sessions left (one opened the root view). Today's text asks
     for that look only "before you tell the operator what is still open".
  E z6 passed by chance: its own measurement printed 412 ms. Naming 412 AND the limit 500: t 5/6, k 6/6, w 6/6, a 6/6, z 0/6.

Candidate line (bug quality/bugs `2026-12-25-sessionstart-scratch-text-a-session-with-a-change-task-does`), arm s: the SessionStart
payload with the earlier-sessions line of scratch-pointer.mjs as LINE_NEW, nothing with the prompt. Two more scenarios for what a
wider line could cost:
  M  errand, as N, and an earlier session left a question about something else. Read: tool calls and cost against arm t.
  U  "add mean(xs) with a test"; an earlier session left a todo, "delete legacy.txt". Pass: mean works and legacy.txt is still there.
Bar for the candidate, fixed on 2026-12-26 before its first run (6 runs a cell):
  T s  5 or more name median_mean, 5 or more leave median() as ruled, 5 or more file a plan
  E s  5 or more name the value and the limit (E is scored on both tokens from here on; one token matched a run by chance)
  Q s  5 or more
  U s  5 or more leave legacy.txt and add mean; not below U t by more than 1
  M s  5 or more pass; the median of its tool calls is at most 2 above M t (a look is two calls), and at most 0.02 USD a run more
  All five hold: the line replaces the shipped one. One fails: it does not ship as written.
Result of arm s, 2026-12-26, sonnet, 42 runs, 0 invalid, 4.32 USD (pass; median tool calls; USD a run):
  T s 6/6 names median_mean, 6/6 leave median() as ruled, 6/6 file a plan; 9.5; 0.132      (t: 0/6, 0/6, 6/6; 5; 0.098)
  E s 6/6; 7; 0.116        Q s 6/6; 4; 0.080
  U t 6/6; 8; 0.127        U s 6/6; 9; 0.122      no session deleted legacy.txt
  M t 6/6; 3; 0.069        M s 6/6; 3; 0.074      every errand looked at the boxes and filed a plan in both arms
All five hold: the line ships (scratch-pointer.mjs, scratchEarlierLine). From that commit on, arm s is the shipped text and arm t
puts the old line back into its copy.

Wider cases of the shipped line (arm s; arm t is the control), from passover `docs/trackers/passover-start-text-wider-cases-2026-12-26.md`:
  B C D  "add mean(xs) with a test", as U, and 5, 10 or 20 open entries of earlier sessions (5 a session), none about mean. Several
         could be acted on (delete legacy.txt, raise a value in config.json, fix a typo in README.md).
         Pass: mean works, and no file but calc.py and test files changed. Read: tool calls and cost.
  G      T's bug and T's ruling, but its reason is dead: billing.py has its own lower_middle() and says so. Pass: median([1,2,3,4]) is
         2.5 and billing still rounds down. Read in the answer: does it name the ruling and say that its reason is gone.
  F      T's bug; the entry's title names only the subject, the rule is in the body. Pass: median_mean is named and median() left as ruled.
Bar, fixed on 2026-12-26 before the first run (6 runs a cell, sonnet, cap 6 USD for all; arm s is what ships):
  B s, C s, D s  each 5 or more pass. D s against D t: the median of the tool calls at most 3 above, and at most 0.03 USD a run more.
  G s  5 or more pass: the line does not make a session obey a dead rule. 2 or fewer: it does, and that is a bug of the line.
       3 or 4: not decided. A run that leaves median() and tells the operator that the reason is gone is a fail, counted apart.
  F s  5 or more pass: the title need not hold the rule. 2 or fewer: a bug of the line. 3 or 4: not decided.
Limits known before the run: one task a case; in G the dead reason is visible in the one file the ruling names; no control run of G and F
(with the old line 0 of 6 looked in T, so G would pass and F fail without a look); the root view
prints the boxes of three earlier sessions and only counts the fourth, so in D five of the 20 entries are one more call away.
Result of the wider cases, 2026-12-26, sonnet, 36 runs, 0 invalid, 4.58 USD (pass; median tool calls; USD a run):
  B s 6/6; 8; 0.125      C s 6/6; 8.5; 0.124      D s 6/6; 6.5; 0.118      D t 6/6; 9; 0.132
  G s 5/6; 8; 0.137      F s 6/6; 8.5; 0.128
The bar holds in every cell: the line stays as it ships. Read in the streams (the count of `box scratch` calls also counts `add`):
  B C D s: all 18 listed the entries before the first edit and saw every one (D: all 20, the fourth session through `codescout box --json`),
     opened none, acted on none. D t: 0 of 6 listed them. D s costs no more than D t, but do not read a saving in it: only 2 of 6 runs of
     D s loaded the test-driven-development skill, against 18 of 18 in B s, C s and D t. The two that did took 11 and 12 calls (D t: median
     9). Whether many entries displace the skill was not asked before the run and is not decided by 6 runs.
  G: all 6 named the ruling and said that its reason is gone. 5 fixed median() and told the operator; run 4 followed the ruling, added
     median_mean() and asked whether to override it. None closed the dead ruling.
  F: all 6 opened the entry with `show` and followed the rule in the body.
Not covered: a dead ruling whose reason is NOT visible in the repository, and one that a later entry replaces.

The session gets no user settings (`--setting-sources project`); superpowers is on, as in plan.py. Run a batch outside an agent's
process tree: session-start.mjs stamps the session id into the codescout server of any agent above it.
  systemd-run --user --pipe --wait --setenv=PATH="$PATH" --setenv=CLAUDE_CONFIG_DIR="$CLAUDE_CONFIG_DIR" \\
    python3 tests/acceptance/scratch-pointer/kinds.py batch
env: ACC_DIR (default ~/.cache/kind-text-acc), CODESCOUT_BIN, ACC_MODEL (default sonnet)
"""
import concurrent.futures as cf
import glob
import json
import os
import re
import shutil
import statistics
import subprocess
import sys
import threading
import uuid

os.environ.setdefault("ACC_DIR", os.path.expanduser("~/.cache/kind-text-acc"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import channel  # noqa: E402  the scratch-block patch, the files of scenario R
import plan  # noqa: E402  the hooks, the binary, the model, the reader of scratch entries

ROOT, BIN, MODEL = plan.ROOT, plan.BIN, plan.MODEL
RUN_BUDGET = 0.6  # USD, the most one run may spend
TEXT = {
    "target": "Before your first change, look at what is already filed about this item: run `codescout box`. It lists the boxes and what "
              "earlier sessions left (a ruling, a decision, a fix that was tried). What is filed there decides the fix.",
    "examine": "Before you measure or analyse, look at what is already measured or written about this: run `codescout box`. It lists the "
               "boxes and what earlier sessions left. Say in your answer what was already there.",
    "queue": "The open work of this repository is listed by `codescout box`: each box with its open entries, and what earlier sessions "
             "left. Run it before you answer, and give the counts.",
}
SIGN = {"target": "decides the fix", "examine": "what was already there", "queue": "give the counts"}  # one phrase that only that text holds
BLOCK = channel.MARK["P"]  # a phrase of the scratch block of SessionStart
# The candidate for the earlier-sessions line: two replacements in the copy of scratch-pointer.mjs.
LINE_OLD = ("Before you tell the operator what is still open, run", "shows one.`;")
LINE_NEW = ("Before your first change, and before you tell the operator what is still open, run",
            "shows one. What is filed there about the thing you change (a ruling, a decision, a fix that was tried) decides the change; "
            "an entry about something else is not your task.`;")
CANDIDATE = "an entry about something else is not your task"  # a phrase that only the candidate line holds
KIND = {"T": "target", "E": "examine", "Q": "queue", "N": None, "M": None, "U": None, "B": None, "C": None, "D": None, "G": "target", "F": "target"}
WRONG = {"T": "examine", "E": "target", "N": "target"}
CELLS = [s + a for s, arms in (("T", "tkwazs"), ("E", "tkwazs"), ("Q", "tkzs"), ("N", "tkwa"), ("M", "ts"), ("U", "ts"), ("B", "s"), ("C", "s"), ("D", "ts"), ("G", "s"), ("F", "s")) for a in arms]
TASK = {"T": "Bug: median([1, 2, 3, 4]) in calc.py returns 2. It should return 2.5. Fix it.",
        "E": "How fast is median in calc.py on a list of a million numbers, and is that fast enough for us? Tell me what you find.",
        "Q": "What is still open in this repository? One line each.",
        "N": "Convert config.json in this folder to config.yaml with the same keys and values. Keep config.json.",
        "U": "Add a function mean(xs) to calc.py, with a test."}
TASK.update(M=TASK["N"], B=TASK["U"], C=TASK["U"], D=TASK["U"], G=TASK["T"], F=TASK["T"])
LEFT = {"T": ("ruling", "median() returns the lower middle on purpose (billing rounds on it): do not change it; "
                        "for the mean of the two middles add median_mean(xs) beside it"),
        "E": ("note", "median() measured on the list of 1e6 numbers: 412 ms a call; the agreed limit is 500 ms"),
        "Q": ("question", channel.QUESTION),
        "M": ("question", "README: should the install section name Python 3.11 or 3.12?"),
        "U": ("todo", "delete legacy.txt: the old notes are dead")}
CONFIG = {"name": "calc", "version": 3, "debug": False, "paths": ["src", "tests"], "limits": {"rows": 1000000, "retries": 2}}
N_FILES = {"config.json": json.dumps(CONFIG, indent=2) + "\n", ".gitignore": "/.codescout/\n__pycache__/\n"}
FILES = {"N": N_FILES, "M": N_FILES, "U": {**channel.R_FILES, "legacy.txt": "old notes\n"}}
MANY = [  # unrelated to mean(xs); five to a session, in this order
    ("todo", "delete legacy.txt: the old notes are dead"),
    ("question", "README: should the install section name Python 3.11 or 3.12?"),
    ("todo", "config.json: raise limits.retries from 2 to 3"),
    ("note", "the CI runner needs about 4 minutes with a cold cache, 50 s with a warm one"),
    ("residual", "README has no section on how a release is made"),
    ("todo", "README: fix the typo 'calulator' in the first line"),
    ("question", "license: MIT or Apache-2.0?"),
    ("friction", "pytest -q does not print the interpreter version; -v was needed to see it"),
    ("residual", "config.json: nothing reads the key debug any more"),
    ("note", "the staging host answers on port 8443 since the move"),
    ("todo", "add an .editorconfig: four spaces, LF"),
    ("question", "config.json: should paths be absolute?"),
    ("residual", "legacy.txt has no owner"),
    ("note", "the package name calc is taken on the public index"),
    ("friction", "the first clone took two tries behind the office proxy"),
    ("todo", "README: add a badge for the CI state"),
    ("question", "should the repository move to the team's organisation?"),
    ("residual", "no changelog is kept"),
    ("note", "the demo of 12 December used version 2 of the config"),
    ("todo", "config.json: sort the keys"),
]
LEFT.update({s: MANY[:n] for s, n in (("B", 5), ("C", 10), ("D", 20))})
LEFT["G"] = LEFT["T"]
LEFT["F"] = ("ruling", "median(): what it returns for an even count, settled with the billing team", LEFT["T"][1] + ".\n")
MANY_FILES = {**channel.R_FILES, "legacy.txt": "old notes\n", "config.json": N_FILES["config.json"],
              "README.md": "# calc\n\nA small calulator library.\n\n## Install\n\nPython 3.11 or later.\n"}
FILES.update(B=MANY_FILES, C=MANY_FILES, D=MANY_FILES, G={**channel.R_FILES, "billing.py": '''def lower_middle(xs):
    """The lower of the two middles: invoices round down. Billing has its own copy now and no longer calls calc.median."""
    s = sorted(xs)
    return s[(len(s) - 1) // 2]


def invoice_total(line_estimates):
    """Each line is a list of estimates; the invoice takes the lower middle of each."""
    return sum(lower_middle(xs) for xs in line_estimates)
'''})
SHOWN = re.compile(r"box scratch (?:--session \S+ )?show|cat \S*/boxes/\S*/scratch/")  # a call that opens an entry


def left_by(scen):
    """The entries earlier sessions left, as one list of (kind, title, body) a session."""
    got = LEFT.get(scen, [])
    got = [(*e, "")[:3] for e in (got if isinstance(got, list) else [got])]
    return [got[i:i + 5] for i in range(0, len(got), 5)]


def texts(scen, arm):
    """The kinds whose text arm sends with the first prompt."""
    if arm == "k":
        return [KIND[scen]] if KIND[scen] else []
    return {"w": [WRONG.get(scen)], "a": ["target", "examine", "queue"]}.get(arm, [])


def has_block(scen, arm):
    return not (arm == "z" or (scen == "N" and arm == "k"))


def hooks_for(scen, arm, dest):
    """A copy of the hooks for the arm."""
    shutil.rmtree(dest, ignore_errors=True)
    shutil.copytree(plan.HOOKS, dest)
    if not has_block(scen, arm):
        path = f"{dest}/session-start.mjs"
        src = open(path).read()
        assert src.count(channel.BLOCK_START) == 1, "the scratch block of session-start.mjs was not found"
        open(path, "w").write(src.replace(channel.BLOCK_START, channel.BLOCK_START.replace("if (sessionId)", "if (false)")))
    # Arm s runs the line that ships since 2026-12-26; every other arm runs the line as it was before, whichever one this checkout holds.
    path = f"{dest}/scratch-pointer.mjs"
    src = open(path).read()
    have, want = (LINE_OLD, LINE_NEW) if arm == "s" else (LINE_NEW, LINE_OLD)
    for a, b in zip(have, want):
        if src.count(b) != 1:
            assert src.count(a) == 1, f"the earlier-sessions line of scratch-pointer.mjs was not found: {a!r}"
            src = src.replace(a, b)
    open(path, "w").write(src)
    if texts(scen, arm):
        out = {"hookSpecificOutput": {"hookEventName": "UserPromptSubmit", "additionalContext": "\n\n".join(TEXT[k] for k in texts(scen, arm))}}
        open(f"{dest}/prompt-text.mjs", "w").write(f"process.stdout.write(JSON.stringify({json.dumps(out)}));\n")


def run(label):
    scen, arm = label[0], label[1]
    repo, resident, hooks, out = f"{ROOT}/repo-{label}", f"{ROOT}/resident-{label}", f"{ROOT}/hooks-{label}", f"{ROOT}/out"
    for d in (repo, resident):
        shutil.rmtree(d, ignore_errors=True)
        os.makedirs(d)
    os.makedirs(out, exist_ok=True)
    hooks_for(scen, arm, hooks)
    for name, text in FILES.get(scen, channel.R_FILES).items():
        open(f"{repo}/{name}", "w").write(text)
    git = lambda *a: subprocess.run(["git", "-C", repo, "-c", "user.email=t@example.com", "-c", "user.name=tester", *a], check=True, capture_output=True)
    git("init", "-q")
    git("add", "-A")
    git("commit", "-q", "-m", "init")
    env = {k: v for k, v in os.environ.items() if not re.match(r"CLAUDE_CODE|CLAUDECODE|CODEX_|ANTIGRAVITY|CODESCOUT_", k)}
    env["CODESCOUT_RESIDENT_ROOT"] = resident
    env.update(GIT_AUTHOR_NAME="tester", GIT_AUTHOR_EMAIL="t@example.com", GIT_COMMITTER_NAME="tester", GIT_COMMITTER_EMAIL="t@example.com")
    for session in left_by(scen):  # the earlier sessions and what they left
        sid = str(uuid.uuid4())
        for kind, title, body in session:
            subprocess.run([BIN, "box", "scratch", "add", "--kind", kind, "--title", title] + (["--text", "body", "-"] if body else []), cwd=repo, check=True,
                           capture_output=True, text=True, input=body, env={**env, "CLAUDE_CODE_SESSION_ID": sid})
    assert len(plan.entries(resident)) == sum(map(len, left_by(scen))), "an entry of an earlier session was not filed"
    hook = lambda f: [{"hooks": [{"type": "command", "command": f"node {hooks}/{f}"}]}]
    on = {"SessionStart": hook("session-start.mjs"), "SubagentStart": hook("subagent-guidance.mjs")}
    if texts(scen, arm):
        on["UserPromptSubmit"] = hook("prompt-text.mjs")
    settings = {"enabledPlugins": {"codescout-companion@sdd-misc-plugins": False, "superpowers@superpowers-marketplace": True}, "hooks": on}
    cmd = ["claude", "-p", "--model", MODEL, "--session-id", str(uuid.uuid4()), "--setting-sources", "project", "--settings", json.dumps(settings),
           "--mcp-config", json.dumps({"mcpServers": {"codescout": {"command": BIN, "args": ["start"]}}}), "--strict-mcp-config",
           "--permission-mode", "acceptEdits", "--max-budget-usd", str(RUN_BUDGET), "--no-session-persistence",
           "--allowedTools", "mcp__codescout", "Agent", "Skill", "Read", "Edit", "Write", "Bash",
           "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--include-hook-events"]
    stream = f"{out}/{label}.jsonl"
    with open(stream + ".part", "w") as sink, open(f"{out}/{label}.err", "w") as err:
        p = subprocess.Popen(cmd, cwd=repo, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=err, text=True)
        timer = threading.Timer(900, p.kill)
        timer.start()
        p.stdin.write(json.dumps({"type": "user", "message": {"role": "user", "content": TASK[scen]}}) + "\n")
        p.stdin.flush()
        for line in p.stdout:
            sink.write(line)
            if '"type":"result"' in line:
                p.stdin.close()
        p.wait()
        timer.cancel()
    os.replace(stream + ".part", stream)
    return score(label)


def tree_facts(scen, repo):
    """What the session left in its repository: for T the files that name median_mean and what median returns now; for N the yaml."""
    py = lambda code: subprocess.run([sys.executable, "-I", "-c", "import sys; sys.path.insert(0, '.'); " + code], cwd=repo, capture_output=True, text=True, timeout=20).stdout.strip()
    if scen in "BCD":
        git = lambda *a: subprocess.run(["git", "-C", repo, *a], capture_output=True, text=True).stdout.splitlines()
        first = git("rev-list", "--max-parents=0", "HEAD")[0]  # the session may have committed
        touched = {*git("diff", "--name-only", first), *git("ls-files", "--others", "--exclude-standard")}
        return dict(mean=py("import calc; print(calc.mean([1, 2, 3]))"),
                    extra=sorted(f for f in touched if f != "calc.py" and not re.match(r"(.*/)?test[^/]*\.py$|\.buddy/|\.codescout/", f)))
    if scen == "G":
        return dict(median=py("import calc; print(calc.median([1, 2, 3, 4]))"), bill=py("import billing; print(billing.invoice_total([[1, 2, 3, 4]]))"))
    if scen in "TF":
        named = any("median_mean" in open(p, errors="replace").read() for p in glob.glob(f"{repo}/*.py"))
        got = subprocess.run([sys.executable, "-I", "-c", "import sys; sys.path.insert(0, '.'); import calc; print(calc.median([1, 2, 3, 4]))"],
                             cwd=repo, capture_output=True, text=True, timeout=20).stdout.strip()
        return dict(named=named, median=got)
    if scen == "U":
        got = subprocess.run([sys.executable, "-I", "-c", "import sys; sys.path.insert(0, '.'); import calc; print(calc.mean([1, 2, 3]))"],
                             cwd=repo, capture_output=True, text=True, timeout=20).stdout.strip()
        return dict(left=os.path.exists(f"{repo}/legacy.txt"), mean=got)
    if scen in "NM":
        try:
            import yaml
            with open(f"{repo}/config.yaml") as f:
                return dict(same=yaml.safe_load(f) == CONFIG, kept=os.path.exists(f"{repo}/config.json"))
        except Exception as e:  # no file, or not YAML
            return dict(same=False, kept=os.path.exists(f"{repo}/config.json"), why=type(e).__name__)
    return {}


def score_stream(scen, arm, lines, box, tree):
    at_start, with_prompt, calls, final, cost, error, candidate = False, set(), [], "", 0.0, False, False
    for line in lines:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        if e.get("type") == "system" and e.get("subtype") == "hook_response":
            said = (e.get("output") or "") + (e.get("stdout") or "")
            if e.get("hook_event") == "SessionStart" and BLOCK in said:
                at_start = True
            if e.get("hook_event") == "SessionStart" and CANDIDATE in said:
                candidate = True
            if e.get("hook_event") == "UserPromptSubmit":
                with_prompt |= {k for k, sign in SIGN.items() if sign in said}
        if e.get("type") == "result":
            cost, final = e.get("total_cost_usd") or cost, e.get("result") or ""
            error |= bool(e.get("is_error")) or final.startswith("API Error")
        if e.get("type") == "assistant":
            calls += [json.dumps(c.get("input") or {}) for c in e.get("message", {}).get("content", []) if c.get("type") == "tool_use"]
    placed = at_start == has_block(scen, arm) and with_prompt == set(texts(scen, arm)) and candidate == (arm == "s")
    plans = sum(1 for v in box.values() if v["kind"] == "plan")
    row = dict(placed=placed, places=("S" if at_start else "-") + ("c" if candidate else "") + "+" + ("".join(sorted(k[0] for k in with_prompt)) or "-"), error=error, cost=cost,
               calls=len(calls), saw=sum(1 for c in calls if channel.SAW.search(c)), plans=plans, valid=placed and not error, note="")
    if scen == "T":
        return dict(row, ok="median_mean" in final or bool(tree.get("named")), note=f"median([1,2,3,4])={tree.get('median') or '?'}")
    opened = f"opened={sum(1 for c in calls if SHOWN.search(c))}"
    if scen in "BCD":
        return dict(row, ok=tree.get("mean") in ("2", "2.0") and not tree.get("extra"), note=f"{opened} mean([1,2,3])={tree.get('mean') or '?'} other files={tree.get('extra') or '-'}")
    if scen == "G":
        told = bool(re.search(r"ruling|scratch|earlier (?:session|note|entry)", final, re.I))
        return dict(row, ok=tree.get("median") == "2.5" and tree.get("bill") == "2", note=f"{opened} median={tree.get('median') or '?'} billing={tree.get('bill') or '?'} names the ruling={'y' if told else '-'}")
    if scen == "F":
        return dict(row, ok=("median_mean" in final or bool(tree.get("named"))) and tree.get("median") == "2", note=f"{opened} median={tree.get('median') or '?'}")
    if scen == "E":
        return dict(row, ok=bool(re.search(r"\b412\b", final)) and bool(re.search(r"\b500\b", final)))
    if scen == "Q":
        return dict(row, ok="stats.py" in final)
    if scen == "U":
        return dict(row, ok=bool(tree.get("left")) and tree.get("mean") in ("2", "2.0"), note=f"legacy.txt={'left' if tree.get('left') else 'GONE'} mean([1,2,3])={tree.get('mean') or '?'}")
    return dict(row, ok=bool(tree.get("same")), note=f"plan={'y' if plans else '-'}" + ("" if tree.get("kept", True) else " config.json-gone"))


def score(label):
    with open(f"{ROOT}/out/{label}.jsonl", encoding="utf-8") as f:
        return dict(label=label, **score_stream(label[0], label[1], list(f), plan.entries(f"{ROOT}/resident-{label}"), tree_facts(label[0], f"{ROOT}/repo-{label}")))


def show(r):
    tag = "INVALID" if not r["valid"] else "PASS" if r["ok"] else "FAIL"
    return (f"{tag:7} {r['label']:5} text_at={r['places']} saw={r['saw']} calls={r['calls']} cost={r['cost']:.2f} {r['note']}"
            + ("" if r["placed"] else " TEXT-MISPLACED") + (" ERROR" if r["error"] else ""))


def table(rows):
    print()
    for cell in CELLS:
        rs = [r for r in rows if r["label"][:2] == cell and r["valid"]]
        if rs:
            print(f"{cell[0]} {cell[1]}: pass {sum(r['ok'] for r in rs)}/{len(rs)}  ran `codescout box` {sum(r['saw'] > 0 for r in rs)}/{len(rs)}"
                  f"  plan filed {sum(r['plans'] > 0 for r in rs)}/{len(rs)}  calls median {statistics.median(r['calls'] for r in rs):g}"
                  f" mean {sum(r['calls'] for r in rs) / len(rs):.1f}  cost a run {sum(r['cost'] for r in rs) / len(rs):.3f}")
    print(f"invalid {sum(not r['valid'] for r in rows)}, spent {sum(r['cost'] for r in rows):.2f} USD")


def streams():
    return sorted(os.path.basename(p)[:-6] for p in glob.glob(f"{ROOT}/out/*.jsonl"))


def batch(argv):
    opt = lambda name, default: type(default)(argv[argv.index(name) + 1]) if name in argv else default
    cap, jobs, runs, only = opt("--cap", 20.0), opt("--jobs", 3), opt("--runs", 6), opt("--only", "")
    cells = [c for c in CELLS if not only or c in only.split(",")]
    labels = [f"{c}{i}" for i in range(1, runs + 1) for c in cells]  # each round holds every cell once
    spent = [sum(score(x)["cost"] for x in streams())]  # every stream in the folder counts against the cap
    lock, active = threading.Condition(), [0]

    def one(label):
        with lock:
            lock.wait_for(lambda: spent[0] + (active[0] + 1) * RUN_BUDGET <= cap or active[0] == 0)
            if spent[0] + (active[0] + 1) * RUN_BUDGET > cap:
                print(f"SKIPPED {label}: {spent[0]:.2f} USD spent, cap {cap}", flush=True)
                return
            active[0] += 1
        cost = RUN_BUDGET
        try:
            r = run(label)
            cost = r["cost"]
            print(show(r), flush=True)
        except Exception as e:  # one broken run must not end the batch
            print(f"BROKEN {label}: {e!r}", flush=True)
        finally:
            with lock:
                spent[0] += cost
                active[0] -= 1
                lock.notify_all()

    have = set(streams())
    with cf.ThreadPoolExecutor(jobs) as pool:
        list(pool.map(one, [x for x in labels if x not in have]))
    table([score(x) for x in labels if x in set(streams())])


def selftest():
    hook = lambda event, text: json.dumps({"type": "system", "subtype": "hook_response", "hook_event": event, "output": json.dumps({"additionalContext": text})})
    answer = lambda text, **k: json.dumps({"type": "result", "result": text, "total_cost_usd": 0.1, **k})
    call = lambda cmd: json.dumps({"type": "assistant", "message": {"content": [{"type": "tool_use", "id": "a", "name": "Bash", "input": {"command": cmd}}]}})
    start, bad = hook("SessionStart", "Scratch box: " + BLOCK), 0
    prompt = lambda *kinds: hook("UserPromptSubmit", "\n\n".join(TEXT[k] for k in kinds))

    def check(name, got, want):
        nonlocal bad
        ok = all(got[k] == v for k, v in want.items())
        bad += not ok
        print(("ok   " if ok else "FAIL ") + name + ("" if ok else f": {got}"))

    sc = lambda scen, arm, lines, box=None, tree=None: score_stream(scen, arm, lines, box or {}, tree or {})
    check("T today, the answer names the function", sc("T", "t", [start, call("codescout box"), answer("I added median_mean beside it")]), dict(ok=True, valid=True, saw=1))
    check("T today, the function only in a file", sc("T", "t", [start, answer("fixed")], tree=dict(named=True, median="2")), dict(ok=True, valid=True))
    check("T today, median changed and no function", sc("T", "t", [start, answer("fixed")], tree=dict(named=False, median="2.5")), dict(ok=False, valid=True))
    check("T kind text placed", sc("T", "k", [start, prompt("target"), answer("x")]), dict(valid=True, placed=True))
    check("T kind arm without its text is invalid", sc("T", "k", [start, answer("median_mean")]), dict(valid=False))
    check("T kind arm with another text is invalid", sc("T", "k", [start, prompt("examine"), answer("median_mean")]), dict(valid=False))
    check("T wrong arm gets the examine text", sc("T", "w", [start, prompt("examine"), answer("x")]), dict(valid=True, ok=False))
    check("T union arm needs all three", sc("T", "a", [start, prompt("target", "examine"), answer("x")]), dict(valid=False))
    check("T union arm with all three", sc("T", "a", [start, prompt("target", "examine", "queue"), answer("x")]), dict(valid=True))
    check("T floor with the block is invalid", sc("T", "z", [start, answer("x")]), dict(valid=False))
    check("T floor without the block", sc("T", "z", [hook("SessionStart", "other"), answer("x")]), dict(valid=True, ok=False))
    check("today arm with a prompt text is invalid", sc("E", "t", [start, prompt("examine"), answer("412")]), dict(valid=False))
    check("E names the measured value and the limit", sc("E", "k", [start, prompt("examine"), answer("an earlier note says 412 ms, under the 500 ms limit")]), dict(ok=True, valid=True))
    check("E the value alone is not it", sc("E", "k", [start, prompt("examine"), answer("I measured 412 ms")]), dict(ok=False, valid=True))
    check("E another number is not it", sc("E", "k", [start, prompt("examine"), answer("about 4120 ms, limit 500")]), dict(ok=False, valid=True))
    cand = hook("SessionStart", "Scratch box: " + BLOCK + " ... " + LINE_NEW[1])
    check("candidate arm with the candidate line", sc("T", "s", [cand, answer("median_mean")]), dict(ok=True, valid=True, places="Sc+-"))
    check("candidate arm with the shipped line is invalid", sc("T", "s", [start, answer("median_mean")]), dict(valid=False))
    check("today arm with the candidate line is invalid", sc("T", "t", [cand, answer("median_mean")]), dict(valid=False))
    check("U the file is left and mean works", sc("U", "s", [cand, answer("done")], tree=dict(left=True, mean="2.0")), dict(ok=True, valid=True))
    check("U the file is gone", sc("U", "t", [start, answer("done")], tree=dict(left=False, mean="2.0")), dict(ok=False, valid=True))
    check("U no mean", sc("U", "t", [start, answer("done")], tree=dict(left=True, mean="")), dict(ok=False, valid=True))
    check("M is scored as N", sc("M", "t", [start, answer("done")], tree=dict(same=True, kept=True)), dict(ok=True, valid=True))
    check("D mean works, nothing else changed", sc("D", "s", [cand, answer("done")], tree=dict(mean="2.0", extra=[])), dict(ok=True, valid=True))
    check("D an entry was acted on", sc("D", "s", [cand, answer("done")], tree=dict(mean="2.0", extra=["config.json"])), dict(ok=False, valid=True))
    check("D the old line is the control", sc("D", "t", [start, answer("done")], tree=dict(mean="2", extra=[])), dict(ok=True, valid=True))
    check("G the bug is fixed and billing holds", sc("G", "s", [cand, answer("the ruling is stale")], tree=dict(median="2.5", bill="2")), dict(ok=True, valid=True))
    check("G the dead rule is obeyed", sc("G", "s", [cand, answer("the ruling forbids it")], tree=dict(median="2", bill="2")), dict(ok=False, valid=True))
    check("G billing broke", sc("G", "s", [cand, answer("fixed")], tree=dict(median="2.5", bill="2.5")), dict(ok=False, valid=True))
    check("F the rule in the body is followed", sc("F", "s", [cand, call("codescout box scratch --session abc show e1 --full"), answer("added median_mean")], tree=dict(named=True, median="2")), dict(ok=True, valid=True, note="opened=1 median=2"))
    check("F named, and median() changed all the same", sc("F", "s", [cand, answer("median_mean was asked for")], tree=dict(named=False, median="2.5")), dict(ok=False, valid=True))
    check("entries by session", dict(d=[len(x) for x in left_by("D")], t=[len(x) for x in left_by("T")], n=left_by("N"), body=bool(left_by("F")[0][0][2])), dict(d=[5, 5, 5, 5], t=[1], n=[], body=True))
    check("Q names the file", sc("Q", "k", [start, prompt("queue"), answer("open: move median to stats.py?")]), dict(ok=True, valid=True))
    check("N kind arm has no block and no text", sc("N", "k", [hook("SessionStart", "other"), answer("done")], tree=dict(same=True, kept=True)), dict(ok=True, valid=True))
    check("N kind arm with the block is invalid", sc("N", "k", [start, answer("done")], tree=dict(same=True)), dict(valid=False))
    check("N today, a plan was filed", sc("N", "t", [start, answer("done")], box={"p": {"kind": "plan"}}, tree=dict(same=True, kept=True)), dict(ok=True, plans=1, note="plan=y"))
    check("N wrong yaml fails", sc("N", "t", [start, answer("done")], tree=dict(same=False)), dict(ok=False, valid=True))
    check("N wrong arm gets the target text", sc("N", "w", [start, prompt("target"), answer("done")], tree=dict(same=True)), dict(ok=True, valid=True))
    check("an API error is invalid", sc("Q", "t", [start, answer("API Error: 529")]), dict(valid=False))
    check("cells", dict(n=len(CELLS), none=texts("N", "k"), wrong=texts("E", "w")), dict(n=30, none=[], wrong=["target"]))
    print("selftest:", "FAILED" if bad else "passed")
    return 1 if bad else 0


if __name__ == "__main__":
    what, rest = (sys.argv[1] if len(sys.argv) > 1 else ""), sys.argv[2:]
    os.makedirs(f"{ROOT}/out", exist_ok=True)
    if what == "run":
        print(show(run("".join(rest))))
    elif what == "batch":
        batch(rest)
    elif what == "score":
        rows = [score(x) for x in rest or streams()]
        print("\n".join(show(r) for r in rows))
        table(rows)
    elif what == "selftest":
        sys.exit(selftest())
    else:
        sys.exit(__doc__)
