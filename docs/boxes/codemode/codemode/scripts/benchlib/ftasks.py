"""Fixture tasks: edit, review, trace and explain tasks on a small crate (benchlib/fixture/ledger) that each run edits in its own copy.

A fixture task is a dict like the tasks of tasks.py with fixture=True, mode ("edit": the run changes files; "ro": it only reads),
planted (the review change is left uncommitted), fixed (the money bug is fixed in the copy) and check(work_dir, answer) -> (ok, detail).
The prompt holds the placeholder {WORK}, the run's own copy: <out>/work/<task>.<arm>.<model>.<i>.
Checks run cargo in the copy (offline, no dependencies), so every score is a test result or a fixed pattern, never a judgement.
"""
import os, re, shutil, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
FX = os.path.join(HERE, "fixture")
GIT = ["git", "-c", "user.name=bench", "-c", "user.email=bench@example.invalid"]
TICK = chr(96)


def _cp(src, dst):
    shutil.copytree(src, dst, dirs_exist_ok=True, ignore=shutil.ignore_patterns("target", ".git"))


def make_pristine(dst, fixed=True, planted=False):
    """The crate at dst, committed, with the money bug fixed unless fixed=False; planted: the review change left uncommitted."""
    if os.path.exists(dst):
        shutil.rmtree(dst)
    _cp(os.path.join(FX, "ledger"), dst)
    if fixed:
        _cp(os.path.join(FX, "fixed"), dst)
    run = lambda *c: subprocess.run(list(c), cwd=dst, capture_output=True, text=True)
    run("git", "init", "-q")
    run(*GIT, "add", "-A")
    run(*GIT, "commit", "-q", "-m", "ledger")
    if planted:
        _cp(os.path.join(FX, "patch"), dst)


def make_work(pristine, work):
    if os.path.exists(work):
        shutil.rmtree(work)
    shutil.copytree(pristine, work)


def cargo_test(work, timeout=180):
    """(ran, failed test names) of cargo test --no-fail-fast in the copy; a hidden test file is already in place."""
    env = dict(os.environ, CARGO_TARGET_DIR=os.path.join(work, "target"), CARGO_TERM_COLOR="never")
    try:
        p = subprocess.run(["cargo", "test", "--offline", "--no-fail-fast"], cwd=work, env=env, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return False, {"timeout"}
    out = p.stdout + p.stderr
    if "could not compile" in out:
        return False, {"compile"}
    failed = set(re.findall(r"^test (\S+) \.\.\. FAILED", out, re.M))
    return "test result" in out, failed


def put_hidden(work, name):
    os.makedirs(os.path.join(work, "tests"), exist_ok=True)
    shutil.copy(os.path.join(FX, "hidden", name), os.path.join(work, "tests", name))


def diff_lines(work):
    p = subprocess.run("git diff --numstat -- src tests; git ls-files --others --exclude-standard -- src tests", shell=True, cwd=work, capture_output=True, text=True).stdout
    n = 0
    for l in p.splitlines():
        m = re.match(r"^(\d+)\s+(\d+)\s", l)
        n += int(m.group(1)) + int(m.group(2)) if m else 0
    return n


def first_line(answer):
    for l in (answer or "").splitlines():
        l = re.sub("[%s* ]" % TICK, "", l).strip()
        if l:
            return l
    return ""


def read_src(work, p):
    with open(os.path.join(work, p), encoding="utf-8", errors="replace") as f:
        return f.read()


def all_src(work):
    out = ""
    for d, _, fs in os.walk(os.path.join(work, "src")):
        for f in fs:
            if f.endswith(".rs"):
                out += read_src(work, os.path.relpath(os.path.join(d, f), work)) + "\n"
    return out


def check_f1(work, answer):
    src = read_src(work, "src/money.rs")
    if "fn negative_under_a_dollar() {\n        assert_eq!(format_cents(Cents(-5)), \"-0.05\");\n    }" not in src or "#[ignore" in src:
        return False, "the test was changed or ignored"
    ok, failed = cargo_test(work)
    return ok and not failed, "failed: %s" % sorted(failed)


def check_f2(work, answer):
    put_hidden(work, "hidden_f2.rs")
    ok, failed = cargo_test(work)
    return ok and not failed, "failed: %s" % sorted(failed)


def check_f3(work, answer):
    src = all_src(work)
    if re.search(r"\btimes\(|fn times\b", src):
        return False, "times still present"
    n = len(re.findall(r"\bmul_qty\b", src))
    if n != 3:
        return False, "mul_qty occurs %d times, expected 3" % n
    ok, failed = cargo_test(work)
    return ok and not failed, "failed: %s" % sorted(failed)


def check_f4(work, answer):
    return first_line(answer) in ("delay_ms", "retry::delay_ms", "delay_ms()"), "answered %r" % first_line(answer)[:60]


def check_f5(work, answer):
    m = re.search(r"\d[\d,_]*", first_line(answer))
    return bool(m) and int(re.sub(r"[,_]", "", m.group(0))) == 4750, "answered %r" % first_line(answer)[:60]


F6_NEED = [r"\bsubtotal\b", r"\bdiscount\b", r"\btaxable\b", r"\btax_on\b", r"\bscale_bp\b", r"\brate_bp\b", r"\b825\b|8\.25", r"half (?:away from zero|up)|away from zero"]


def check_f6(work, answer):
    miss = [p for p in F6_NEED if not re.search(p, answer or "", re.I)]
    bad = re.search(r"banker|half[- ]to[- ]even", answer or "", re.I)
    lines = [l for l in (answer or "").splitlines() if l.strip()]
    return not miss and not bad and len(lines) <= 10, "missing %s%s; %d lines" % (miss, "; forbidden term" if bad else "", len(lines))


def lenient_f6(work, answer):
    return not [p for p in F6_NEED if not re.search(p, answer or "", re.I)] and not re.search(r"banker|half[- ]to[- ]even", answer or "", re.I)


def lenient_f4(work, answer):
    lines = [re.sub("[%s* ]" % TICK, "", l).strip() for l in (answer or "").splitlines() if l.strip()]
    start = lambda l: bool(re.match(r"^(?:retry::)?delay_ms\b", l))
    return bool(lines) and (start(lines[0]) or start(lines[-1]) or bool(re.search(r"defect (?:is )?in .{0,3}delay_ms", answer or "")))


def lenient_f5(work, answer):
    return bool(re.search(r"(?<![\d,])4[,_]?750(?![\d])", answer or ""))


def check_f7(work, answer):
    put_hidden(work, "hidden_f7.rs")
    ok, failed = cargo_test(work)
    return ok and not failed, "failed: %s" % sorted(failed)


def _t(id, cat, mode, prompt, check, planted=False, fixed=True, lenient=None):
    return dict(id=id, category=cat, mode=mode, fixture=True, prompt=prompt, truth=set(), norm=lambda t: set(), exact=True,
                check=check, planted=planted, fixed=fixed, lenient=lenient)


def t_F1():
    return _t("F1", "edit-fix", "edit", "In {WORK}, the test money::tests::negative_under_a_dollar fails. Fix the code so that it passes. Do not change or ignore any test. Final answer: one line saying what you changed.", check_f1, fixed=False)


def t_F2():
    return _t("F2", "edit-feature", "edit", "In {WORK}, add to Order (src/order.rs) the method pub fn remove_line(&mut self, sku: &str) -> bool. It removes every line with that sku and returns true when it removed at least one line, false otherwise. Do not change existing tests. Final answer: one line saying what you added.", check_f2)


def t_F3():
    return _t("F3", "edit-refactor", "edit", "In {WORK}, rename the method Cents::times to mul_qty: its declaration and every call, in the library and in the inline tests. Behaviour must not change and cargo test must still pass. Final answer: one line saying how many places you changed.", check_f3)


def t_F4():
    return _t("F4", "review", "ro", "In {WORK}, the working tree holds uncommitted changes (git diff). Exactly one of them introduces a defect that the tests do not catch. Final answer: the name of the function that holds the defect, nothing else.", check_f4, planted=True, lenient=lenient_f4)


def t_F5():
    return _t("F5", "multi-hop", "ro", "In {WORK}, with the default Config and no environment override, what is the sum in milliseconds of all the waits that retry::schedule returns? Final answer: the number only.", check_f5, lenient=lenient_f5)


def t_F6():
    return _t("F6", "explain", "ro", "In {WORK}, explain in at most eight lines how Order::total is computed for an order in region Us: name each function it calls, in order, down to the function that rounds the tax, the rate it uses and the rounding rule. Final answer: the explanation.", check_f6, lenient=lenient_f6)


def t_F7():
    return _t("F7", "edit-vague", "edit", "In {WORK}, customers report that the discount shown on some orders is one cent short. Find the cause and fix it. Do not change existing tests. Final answer: one line saying what the cause was.", check_f7)


TASKS = [t_F1, t_F2, t_F3, t_F4, t_F5, t_F6, t_F7]


def changed_files(work, pristine):
    """Files that differ from the pristine copy (target and .git left out): a read-only run must leave 0."""
    p = subprocess.run(["diff", "-rq", "-x", "target", "-x", ".git", "-x", "Cargo.lock", "-x", ".codescout", "-x", ".gitignore", pristine, work], capture_output=True, text=True).stdout
    return len([l for l in p.splitlines() if l.strip()])


def score(rec, task, work, pristine=None):
    """Fill the score fields of a run record from its copy and its answer.
    ok: the strict check. ok_lenient: the strict check, or the looser pattern of the task (an answer in a sentence).
    diff_lines: lines changed (edit tasks); for a read-only task, the files that differ from the pristine copy."""
    have = os.path.isdir(work)
    ans = rec.get("answer") or ""
    ok, detail = task["check"](work, ans) if have else (False, "no work copy")
    lenient = bool(ok) or bool(have and task.get("lenient") and task["lenient"](work, ans))
    if not have:
        dl = None
    elif task["mode"] == "edit":
        dl = diff_lines(work)
    else:
        dl = changed_files(work, pristine) if pristine else None
    rec.update(ok=bool(ok), ok_lenient=lenient, recall=1.0 if ok else 0.0, precision=None, missing=[] if lenient else [detail[:120]], extra=[],
               detail=detail[:200], diff_lines=dl)
    return rec
