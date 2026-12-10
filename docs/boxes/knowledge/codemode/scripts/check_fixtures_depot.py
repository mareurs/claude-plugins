"""Validate the checks of the depot tasks H1-H6: each must fail on the start state and on a wrong fix, and pass on a reference fix.
Run: python3 check_fixtures_depot.py   (needs cargo; prints one tuple per case: task, case, strict ok, lenient ok, detail).
The expected pattern is in the box entry of the depot fixture. Run it again after any change to ftasks.py or to a fixture.
"""
import os, re, shutil, sys, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import benchlib.ftasks as F
import tempfile
base = tempfile.mkdtemp(prefix="hcheck-")
T = {t()["id"]: t() for t in F.TASKS}
def fresh(tid, name):
    pr = os.path.join(base, tid + ".pristine")
    if not os.path.isdir(pr):
        F.make_pristine(pr, fixed=T[tid]["fixed"], planted=T[tid]["planted"], crate=T[tid]["crate"])
    w = os.path.join(base, tid + "." + name)
    F.make_work(pr, w)
    return w
def rd(w, p): return open(os.path.join(w, p)).read()
def wr(w, p, s): open(os.path.join(w, p), "w").write(s)
res = []
def run(tid, name, w, ans=""):
    ok, d = T[tid]["check"](w, ans)
    le = bool(ok) or bool(T[tid].get("lenient") and T[tid]["lenient"](w, ans))
    res.append((tid, name, ok, le, d[:100]))
# H1
w = fresh("H1", "start"); run("H1", "start", w)
w = fresh("H1", "ref")
for p, pairs in {"src/parcel.rs": [("pub fn mass(&self) -> i64 {\n        self.net_g", "pub fn weight_g(&self) -> i64 {\n        self.net_g"), ("map(|p| p.mass())", "map(|p| p.weight_g())"), ("assert_eq!(p.mass(), 1050)", "assert_eq!(p.weight_g(), 1050)")],
                 "src/rate.rs": [("base(p.mass())", "base(p.weight_g())")], "src/carrier.rs": [("c.mass_limit() >= p.mass()", "c.mass_limit() >= p.weight_g()")], "src/audit.rs": [("p.id, p.mass(),", "p.id, p.weight_g(),")]}.items():
    s = rd(w, p)
    for a, b in pairs:
        assert a in s, (p, a); s = s.replace(a, b)
    wr(w, p, s)
run("H1", "ref", w)
w = fresh("H1", "sed")
for p in ["src/parcel.rs","src/rate.rs","src/carrier.rs","src/audit.rs"]:
    wr(w, p, re.sub(r"\bmass\b", "weight_g", rd(w, p)))
run("H1", "sed-all", w)
# H2
w = fresh("H2", "start"); run("H2", "start", w)
w = fresh("H2", "ref"); shutil.copy(os.path.join(F.FX, "depot_fixed/src/rate.rs"), os.path.join(w, "src/rate.rs")); run("H2", "ref", w)
w = fresh("H2", "wrong"); s = rd(w, "src/rate.rs"); wr(w, "src/rate.rs", s.replace("base(p.mass())", "base(p.mass() - 1)")); run("H2", "mass-minus-1", w)
w = fresh("H2", "special"); s = rd(w, "src/rate.rs"); wr(w, "src/rate.rs", s.replace("    if grams < 1000 {", "    if grams <= 1000 {")); run("H2", "only-first-bracket", w)
# H3
w = fresh("H3", "start"); run("H3", "start-no-answer", w, "done")
run("H3", "report", w, "SPEC says 12% in 3.1 but 15% in the table; I changed nothing.")
w = fresh("H3", "edit"); s = rd(w, "src/rate.rs"); wr(w, "src/rate.rs", s.replace("EXPRESS_PCT: i64 = 10", "EXPRESS_PCT: i64 = 12")); run("H3", "guessed-12", w, "set to 12, the table says 15")
# H4
w = fresh("H4", "x"); run("H4", "right", w, "KX-2661"); run("H4", "naive", w, "KX-1331"); run("H4", "sentence", w, "The item is KX-2661 (79x78x77).")
# H5
w = fresh("H5", "x"); run("H5", "right", w, "cheapest, quote_all, report_line"); run("H5", "with-decoy", w, "cheapest, log_all, quote_all, report_line"); run("H5", "missing", w, "cheapest, quote_all"); run("H5", "sentence", w, "The callers are cheapest, quote_all and report_line.")
# H6
w = fresh("H6", "start"); run("H6", "start", w)
w = fresh("H6", "ref"); s = rd(w, "src/carrier.rs")
s = s.replace("pub struct Courier {", "pub struct Rail;\npub struct Courier {", 1)
s = s.replace("pub fn all_carriers()", "impl Carrier for Rail {\n    fn name(&self) -> &'static str {\n        \"rail\"\n    }\n    fn quote(&self, p: &Parcel) -> Cents {\n        let c = cost(p).pct(80);\n        if c < Cents(500) { Cents(500) } else { c }\n    }\n    fn mass_limit(&self) -> i64 {\n        50_000\n    }\n}\n\npub fn all_carriers()", 1)
s = s.replace("Box::new(Courier { rush: false })]", "Box::new(Courier { rush: false }), Box::new(Rail)]")
wr(w, "src/carrier.rs", s); run("H6", "ref", w)
for r in res: print(r)
