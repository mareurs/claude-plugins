"""Validate the checks of the ledger tasks F1-F7 against the start state and a reference fix. Run: python3 check_fixtures_ledger.py (needs cargo)."""
import sys, os, shutil, tempfile, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from benchlib import ftasks as FT
tmp = tempfile.mkdtemp()
res = {}
for fn in FT.TASKS:
    t = fn(); k = t["id"]
    if t.get("crate", "ledger") != "ledger": continue
    pr = os.path.join(tmp, "p" + k); w = os.path.join(tmp, "w" + k)
    FT.make_pristine(pr, fixed=t["fixed"], planted=t["planted"]); FT.make_work(pr, w)
    before = t["check"](w, "")
    def sub(p, a, b):
        s = FT.read_src(w, p); assert a in s, (k, a); open(os.path.join(w, p), "w").write(s.replace(a, b))
    ans = ""
    if k == "F1": sub("src/money.rs", 'format!("{}.{:02}", c.0 / 100, (c.0 % 100).abs())', 'format!("{}{}.{:02}", if c.0 < 0 { "-" } else { "" }, c.0.abs() / 100, c.0.abs() % 100)')
    if k == "F2": sub("src/order.rs", "    pub fn subtotal", "    pub fn remove_line(&mut self, sku: &str) -> bool {\n        let n = self.lines.len();\n        self.lines.retain(|l| l.sku != sku);\n        self.lines.len() != n\n    }\n\n    pub fn subtotal")
    if k == "F3":
        for p in ("src/money.rs", "src/order.rs", "src/report.rs"):
            s = FT.read_src(w, p); open(os.path.join(w, p), "w").write(re.sub(r"\btimes\b", "mul_qty", s))
    if k == "F4": ans = "delay_ms"
    if k == "F5": ans = "4750"
    if k == "F6": ans = "total calls subtotal, discount and taxable, then tax, which calls tax_on with rate_bp 825 (8.25 percent); scale_bp rounds half away from zero."
    if k == "F7": sub("src/order.rs", "Cents(self.subtotal().0 * self.discount_pct / 100)", "self.subtotal().scale_bp(self.discount_pct * 100)")
    res[k] = (before, t["check"](w, ans))
for k, v in res.items(): print(k, "before", v[0], "after", v[1])
shutil.rmtree(tmp)
