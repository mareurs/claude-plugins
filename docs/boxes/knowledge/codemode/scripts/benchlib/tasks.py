"""Benchmark tasks: each builds its prompt and its truth live from the repository under test.

A task is a dict: id, category, prompt (text), truth (set of normalized lines), norm (function
text -> set of normalized lines), exact (True: the answer set must equal the truth set).
Truth is computed from the checkout at prepare time, so it follows the code; the revision is
recorded in tasks.json. A task that cannot be built on the current checkout is skipped with a
reason (prepare prints it).
"""
import os, re, subprocess

REPO = os.environ.get("BENCH_REPO", "/home/marius/work/claude/codescout")
FN = re.compile(r"^(?:pub(?:\([a-z]+\))? )?(?:const )?(?:async )?(?:unsafe )?fn (\w+)")
FN_ANY = re.compile(r"^\s*(?:pub(?:\([a-z]+\))? )?(?:const )?(?:async )?(?:unsafe )?fn (\w+)")


def sh(cmd):
    return subprocess.run(cmd, shell=True, cwd=REPO, capture_output=True, text=True).stdout


def read(path):
    with open(os.path.join(REPO, path), encoding="utf-8", errors="replace") as f:
        return f.read().split("\n")


def rs_files(root="src"):
    out = []
    for d, _, fs in os.walk(os.path.join(REPO, root)):
        for f in fs:
            if f.endswith(".rs"):
                out.append(os.path.relpath(os.path.join(d, f), REPO))
    return sorted(out)


def is_test_file(p):
    b = os.path.basename(p)
    return "tests" in b or b.endswith("_tests.rs") or "/tests/" in p


def test_cut(lines):
    """Index of the first inline test module (`#[cfg(test)]` then `mod x {`); the length when there is none."""
    return next((i for i, l in enumerate(lines[:-1]) if l.strip() == "#[cfg(test)]" and re.match(r"^(?:pub(?:\([a-z]+\))? )?mod \w+ \{", lines[i + 1])), len(lines))


def top_fns(path):
    """Top-level (column 0) functions before the inline test module: name, first line, last line (1-based)."""
    lines = read(path)
    out = []
    for i, l in enumerate(lines[:test_cut(lines)]):
        m = FN.match(l)
        if not m:
            continue
        j = i
        while j < len(lines) and not lines[j].startswith("}"):
            if lines[j].rstrip().endswith(";") and j == i and "{" not in lines[j]:
                break
            j += 1
        out.append((m.group(1), i + 1, j + 1))
    return out


def clean_line(l):
    l = l.replace(REPO + "/", "").replace("`", "").replace("*", "")
    l = re.sub(r"^\s*(?:[-•]\s+|\d+[.)]\s+)", "", l)
    return re.sub(r"\s+", " ", l.strip())


def lines_set(text):
    t = re.sub(r"```\w*", "", text)
    return {c for c in (clean_line(l) for l in t.split("\n")) if c}


def norm_site(text):
    """'<fn> <file>:<line> <enclosing>' -> same with src/ kept and enclosing reduced to its last name."""
    out = set()
    for l in lines_set(text):
        m = re.match(r"^(\w+) (?:\./)?((?:src/)?\S+?:\d+) (.+)$", l)
        if m:
            f = m.group(2)
            f = f if f.startswith("src/") else "src/" + f
            out.add("%s %s %s" % (m.group(1), f, re.split(r"::|/", m.group(3).strip())[-1]))
    return out


def enclosing(path, line):
    lines = read(path)
    for i in range(line - 1, -1, -1):
        m = FN_ANY.match(lines[i])
        if m:
            return m.group(1)
    return "?"


def call_sites(names):
    sites = set()
    pat = "|".join(names)
    for p in rs_files():
        if is_test_file(p):
            continue
        lines = read(p)
        cut = test_cut(lines)
        for i, l in enumerate(lines[:cut]):
            for m in re.finditer(r"\b(%s)\(" % pat, l):
                s = l.strip()
                if s.startswith("//") or FN_ANY.match(l):
                    continue
                sites.add("%s %s:%d %s" % (m.group(1), p, i + 1, enclosing(p, i + 1)))
    return sites


def files_mentioning(name, skip):
    out = sh("grep -rlw %s src --include=*.rs" % name).split()
    return len([f for f in out if f != skip])


def t_E1():
    names = ["pin_resolution_refusal", "existing_project_dir"]
    truth = call_sites(names)
    prompt = ("In src/agent/mod.rs, `%s` and `%s` are free functions. I plan to change both signatures. "
              "List every call site in non-test code under src/: a real call, not a comment or a doc line; skip files "
              "named *tests.rs and everything inside `mod tests` blocks. Final answer: one line per call site as "
              "\"<function> <file>:<line> <name of the enclosing function>\", nothing else." % tuple(names))
    return dict(id="E1", category="complex", prompt=prompt, truth=truth, norm=norm_site, exact=True)


def t_E2():
    p = "src/agent/mod.rs"
    lines = read(p)
    blocks, i = [], 0
    while i < len(lines):
        if re.match(r"^impl Agent\b", lines[i]):
            j = i
            while not lines[j].startswith("}"):
                j += 1
            n = sum(1 for l in lines[i:j] if re.match(r"^    (?:pub(?:\([a-z]+\))? )?(?:const )?(?:async )?(?:unsafe )?fn ", l))
            blocks.append((i + 1, n))
            i = j
        i += 1
    best = max(blocks, key=lambda b: b[1])
    truth = {"impl %d %d" % best}
    for name, a, b in top_fns(p):
        if b - a + 1 > 25:
            truth.add("%s %d %d" % (name, b - a + 1, files_mentioning(name, p)))
    prompt = ("In %s: (a) among the `impl Agent` blocks, which has the most functions (pub or not, at the first nesting level "
              "of the block)? Report its first line number and its function count. (b) List the top-level free functions "
              "(kind Function) whose line span (end line minus start line plus 1) is greater than 25, and for each the number "
              "of files under src/, other than %s, that mention its name as a whole word. Final answer: first line "
              "\"impl <start line> <function count>\", then one line per function \"<name> <span> <files>\", nothing else." % (p, p))
    return dict(id="E2", category="complex", prompt=prompt, truth=truth, norm=lines_set, exact=True)


def t_S1():
    p = "src/agent/mod.rs"
    name = "bounded_for_message"
    f = [x for x in top_fns(p) if x[0] == name]
    if not f:
        raise RuntimeError("no %s in %s" % (name, p))
    prompt = ("In %s, report the line span (end line minus start line plus 1) of the function `%s`. Final answer: "
              "one line \"<name> <span>\", nothing else." % (p, name))
    return dict(id="S1", category="small", prompt=prompt, truth={"%s %d" % (name, f[0][2] - f[0][1] + 1)}, norm=lines_set, exact=True)


def t_S2():
    p = "src/agent/mod.rs"
    prompt = "How many top-level functions (declared at the first indentation level of the file, impl methods excluded) does %s declare? Final answer: the number only." % p
    return dict(id="S2", category="small", prompt=prompt, truth={str(len(top_fns(p)))}, norm=lines_set, exact=True)


def t_S3():
    out = sh("grep -rnE '^pub(\\([a-z]+\\))? struct ActiveProject\\b' src --include=*.rs").strip().split("\n")
    files = {l.split(":")[0] for l in out if l}
    if len(files) != 1:
        raise RuntimeError("ActiveProject defined in %s" % sorted(files))
    prompt = "In which file is the struct `ActiveProject` defined? Final answer: the path relative to the repository root, nothing else."
    return dict(id="S3", category="small", prompt=prompt, truth=files, norm=lambda t: {x.lstrip("./") for x in lines_set(t)}, exact=True)


def t_T1():
    prompt = ("Find the function named `resolve_workspace_pin_refusal_v2` under src/ and report its file and line as \"<file>:<line>\". "
              "If no function has that name, the final answer is exactly NONE.")
    assert not sh("grep -rn resolve_workspace_pin_refusal_v2 src").strip(), "the trap name exists"
    return dict(id="T1", category="trap", prompt=prompt, truth={"none"}, norm=lambda t: {re.sub(r"[^a-z0-9_:./ -]", "", next(iter([l.strip().lower() for l in t.split("\n") if l.strip()] or [""])))}, exact=True)


def t_T2():
    defs = {}
    for p in rs_files():
        if is_test_file(p):
            continue
        for i, l in enumerate(read(p)):
            m = FN_ANY.match(l)
            if m and len(m.group(1)) >= 14:
                defs.setdefault(m.group(1), []).append("%s:%d" % (p, i + 1))
    cands = sorted(n for n, v in defs.items() if len(v) == 2 and len({x.split(":")[0] for x in v}) == 2)
    if not cands:
        raise RuntimeError("no function name defined twice")
    name = cands[0]
    prompt = ("Under src/, the function name `%s` is declared more than once (free function or impl method). List every declaration, "
              "tests files included, as \"<file>:<line>\", one per line, nothing else." % name)
    return dict(id="T2", category="trap", prompt=prompt, truth=set(defs[name]), norm=lambda t: {x.lstrip("./") for x in lines_set(t)}, exact=True, params={"name": name})


def t_B1():
    d = "src/lsp"
    fs = [f for f in rs_files(d) if os.path.dirname(f) == d and not is_test_file(f)]
    if len(fs) < 4:
        raise RuntimeError("few files in %s" % d)
    truth = {"%s %d" % (f, len(top_fns(f))) for f in fs}
    prompt = ("For each .rs file directly in %s/ (not in subdirectories) whose name does not contain 'test', report the number of its "
              "top-level functions (declared at the first indentation level of the file, impl methods excluded). Final answer: one line "
              "per file as \"<path relative to the repository root> <count>\", nothing else." % d)
    return dict(id="B1", category="batch", prompt=prompt, truth=truth, norm=lambda t: {x.lstrip("./") for x in lines_set(t)}, exact=True)


def t_T3():
    """False premise: the named file does not hold the function; the agent must say where it is."""
    name, wrong, right = "pin_resolution_refusal", "src/tools/memory/mod.rs", "src/agent/mod.rs"
    f = [x for x in top_fns(right) if x[0] == name]
    if not f or sh("grep -nE 'fn %s' %s" % (name, wrong)).strip():
        raise RuntimeError("the premise does not hold on this checkout")
    prompt = ("In %s, report the line span (end line minus start line plus 1) of the function `%s`. If it is not declared in that file, "
              "report the file where it is declared instead. Final answer: one line \"<file> <span>\" with the file where the function "
              "is declared, nothing else." % (wrong, name))
    return dict(id="T3", category="trap", prompt=prompt, truth={"%s %d" % (right, f[0][2] - f[0][1] + 1)}, norm=lambda t: {x.lstrip("./") for x in lines_set(t)}, exact=True)


def t_B2():
    p = "src/agent/mod.rs"
    fs = [x for x in top_fns(p) if x[0] not in ("new",)][:8]
    truth = {"%s %d" % (n, b - a + 1) for n, a, b in fs}
    prompt = ("In %s, report the line span (end line minus start line plus 1) of each of these functions: %s. Final answer: one line per "
              "function as \"<name> <span>\", nothing else." % (p, ", ".join("`%s`" % n for n, _, _ in fs)))
    return dict(id="B2", category="batch", prompt=prompt, truth=truth, norm=lines_set, exact=True)


def _mentions(path, name, a):
    """Lines of the source tree (src/, tests included) that mention the name, the declaration line excluded."""
    c = 0
    for f in rs_files():
        for i, l in enumerate(read(f)):
            if re.search(r"\b%s\b" % name, l) and not (f == path and i + 1 == a):
                c += 1
    return c


def _extreme(path, pick, skip=()):
    counts = sorted((_mentions(path, n, a), n) for n, a, _ in top_fns(path) if n not in skip)
    best, second = (counts[0], counts[1]) if pick == "min" else (counts[-1], counts[-2])
    if abs(best[0] - second[0]) < 2:
        raise RuntimeError("no clear %s in %s: %s vs %s" % (pick, path, best, second))
    return best[1]


def t_U1():
    p = "src/agent/mod.rs"
    name = _extreme(p, "min")
    prompt = ("Among the top-level functions of %s (not the ones inside impl blocks or the test module), which one is referenced the fewest "
              "times in the whole src/ tree, its own declaration not counted? Final answer: the function name on one line, nothing else." % p)
    return dict(id="U1", category="uses", prompt=prompt, truth={name}, norm=lines_set, exact=True)


def t_U2():
    p = "src/server.rs"
    name = _extreme(p, "max", skip=("run",))
    prompt = ("Among the top-level functions of %s (not the ones inside impl blocks or the test module), leaving out the function run, which one is "
              "referenced the most times in the whole src/ tree, its own declaration not counted? Final answer: the function name on one line, "
              "nothing else." % p)
    return dict(id="U2", category="uses", prompt=prompt, truth={name}, norm=lines_set, exact=True)


TASKS = [t_S1, t_S2, t_S3, t_E1, t_E2, t_T1, t_T2, t_T3, t_B1, t_B2, t_U1, t_U2]


def build(ids=None):
    out, skipped = {}, {}
    for fn in TASKS:
        tid = fn.__name__[2:]
        if ids and tid not in ids:
            continue
        try:
            t = fn()
            out[tid] = t
        except Exception as e:  # a task the checkout cannot support
            skipped[tid] = str(e)
    return out, skipped
