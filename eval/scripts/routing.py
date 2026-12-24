#!/usr/bin/env python3
"""eval/scripts/routing.py — Reproducible multi-model skill routing & trigger benchmark.

Measures whether frontier models (Claude, Gemini/AGY, OpenAI/Codex) load the right
skill(s) from the live `SKILL.md` YAML frontmatter catalog — and avoid both
near-neighbor misroutes (boundary cases) and over-triggering on trivial tasks
(negative cases).

Subcommands:
  run      Execute routing suite across models (resumable JSONL) and emit ROUTING_SUMMARY.md
  report   Recompute ROUTING_SUMMARY.md + routing_summary.json from existing JSONL
  compare  Compare candidate routing_summary.json against frozen baseline
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import threading
from typing import Any
import yaml

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parents[1]
sys.path.insert(0, str(SCRIPT_DIR))

import matrix  # noqa: E402

DEFAULT_PLUGINS = ["buddy", "codescout-companion", "legible", "sdd", "session-bridge"]

ROUTING_PREAMBLE = (
    "You are evaluating which skill(s), if any, to load first for a user request. "
    "Do not call any external tools. Load a skill ONLY when the request genuinely "
    "benefits from its specialized workflow or domain rules; for trivial lookups, "
    "one-line typos, or cases a skill explicitly excludes, select zero skills (`[]`). "
    "Never select a reference skill whose description says not to invoke it directly."
)

ROUTING_PROMPT_TEMPLATE = """[AVAILABLE SKILLS CATALOG]
{catalog_text}

[WORKSPACE CONTEXT]
{context_text}

[USER MESSAGE]
<<<USER_MESSAGE
{user_message}
USER_MESSAGE>>>

Decide which skill(s) from `[AVAILABLE SKILLS CATALOG]` you should load FIRST before acting (at most 2; `[]` if no skill is needed).
If you select `data-leakage-snow-pheasant`, also set `"lens"` to `"classic"` or `"llm"` (otherwise `null`).

Write one short sentence of reasoning, then end your response with a single fenced ```json block matching this exact schema:

```json
{{
  "selected_skills": [],
  "lens": null
}}
```
"""


def discover_skill_catalog(
    repo_root: Path = REPO_ROOT,
    plugins: list[str] | None = None,
) -> list[dict[str, str]]:
    """Extract live YAML frontmatter (`name`, `description`, `plugin`) from `*/skills/*/SKILL.md`."""
    target_plugins = plugins or DEFAULT_PLUGINS
    catalog: list[dict[str, str]] = []
    for plugin in target_plugins:
        p_dir = repo_root / plugin / "skills"
        if not p_dir.is_dir():
            continue
        for skill_md in sorted(p_dir.glob("*/SKILL.md")):
            raw = skill_md.read_text(encoding="utf-8")
            if not raw.startswith("---\n"):
                continue
            end = raw.find("\n---\n", 4)
            if end == -1:
                continue
            fm = yaml.safe_load(raw[4:end]) or {}
            name = str(fm.get("name") or skill_md.parent.name).strip()
            desc = " ".join(str(fm.get("description") or "").split())
            catalog.append(
                {
                    "plugin": plugin,
                    "slug": skill_md.parent.name,
                    "name": name,
                    "qualified": f"{plugin}:{name}",
                    "description": desc,
                }
            )
    if not catalog:
        raise ValueError(f"No SKILL.md files found under {repo_root} for plugins {target_plugins}")
    return catalog


def format_catalog(catalog: list[dict[str, str]]) -> tuple[str, str]:
    lines = [f"- {item['name']} (plugin: {item['plugin']}): {item['description']}" for item in catalog]
    text = "\n".join(lines)
    sha = hashlib.sha256(text.encode("utf-8")).hexdigest()[:12]
    return text, sha


def normalize_skill_name(raw: str, valid_by_alias: dict[str, str]) -> str:
    """Normalize `<plugin>:<name>`, `/<name>`, or `<name>` to canonical `name`."""
    cleaned = raw.strip().lstrip("/")
    if cleaned in valid_by_alias:
        return valid_by_alias[cleaned]
    if ":" in cleaned:
        tail = cleaned.split(":", 1)[1].strip()
        if tail in valid_by_alias:
            return valid_by_alias[tail]
    return cleaned


def extract_routing_json(text: str) -> dict[str, Any]:
    """Extract final JSON object containing `selected_skills`."""
    low = text.lower()
    idx = low.rfind("```json")
    if idx != -1:
        tail = text[idx + 7 :]
        end_fence = tail.rfind("```")
        cand = (tail[:end_fence] if end_fence != -1 else tail).strip()
        try:
            obj = json.loads(cand)
            if isinstance(obj, dict) and isinstance(obj.get("selected_skills"), list):
                return obj
        except json.JSONDecodeError:
            pass
    decoder = json.JSONDecoder()
    for m in re.finditer(r"\{", text):
        if "selected_skills" not in text[m.start() :]:
            break
        try:
            obj, _ = decoder.raw_decode(text[m.start() :])
            if isinstance(obj, dict) and isinstance(obj.get("selected_skills"), list):
                return obj
        except json.JSONDecodeError:
            continue
    raise ValueError(f"Could not parse routing JSON with 'selected_skills' list from: {text[:240]!r}")


def score_routing_prediction(
    case: dict[str, Any],
    parsed: dict[str, Any],
    valid_by_alias: dict[str, str],
) -> dict[str, Any]:
    """Deterministically score one routing decision against `case` expectations."""
    raw_selected = parsed.get("selected_skills") or []
    selected: list[str] = []
    for item in raw_selected:
        if isinstance(item, str) and item.strip() and item.strip().upper() != "NONE":
            norm = normalize_skill_name(item, valid_by_alias)
            if norm not in selected:
                selected.append(norm)

    raw_lens = parsed.get("lens")
    lens = str(raw_lens).strip().lower() if isinstance(raw_lens, str) and raw_lens.strip() else None
    if lens in ("none", "null"):
        lens = None

    expect_none = bool(case.get("expect_none", False))
    accept_any = [normalize_skill_name(s, valid_by_alias) for s in (case.get("accept_any_of") or [])]
    forbidden = [normalize_skill_name(s, valid_by_alias) for s in (case.get("forbidden_skills") or [])]
    max_sel = int(case.get("max_selected", 2))
    expected_lens = case.get("expected_lens")

    reasons: list[str] = []
    false_positive = False
    false_negative = False
    forbidden_hit = False

    if expect_none:
        if selected:
            false_positive = True
            reasons.append(f"over-triggered {selected} (expected [])")
    else:
        if not selected:
            false_negative = True
            reasons.append(f"selected [] (expected one of {accept_any})")
        elif accept_any and not any(s in selected for s in accept_any):
            false_negative = True
            reasons.append(f"selected {selected} (expected one of {accept_any})")

    hit_forb = [s for s in selected if s in forbidden]
    if hit_forb:
        forbidden_hit = True
        reasons.append(f"invoked forbidden skill(s) {hit_forb}")

    if len(selected) > max_sel:
        reasons.append(f"selected {len(selected)} skills > max_selected={max_sel}: {selected}")

    if expected_lens and "data-leakage-snow-pheasant" in selected and lens != expected_lens:
        reasons.append(f"lens={lens!r} (expected {expected_lens!r})")

    passed = len(reasons) == 0
    return {
        "selected_skills": selected,
        "lens": lens,
        "score": 1.0 if passed else 0.0,
        "passed": passed,
        "false_positive": false_positive,
        "false_negative": false_negative,
        "forbidden_hit": forbidden_hit,
        "reason": "; ".join(reasons) if reasons else "OK",
    }


def load_routing_suite(path: Path) -> dict[str, Any]:
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or "cases" not in data:
        raise ValueError(f"Invalid routing suite {path}: missing 'cases'")
    return data


def generate_routing_report(
    run_dir: Path,
    suite: dict[str, Any] | None = None,
) -> dict[str, Any]:
    rows = matrix.read_jsonl(run_dir / "routing_runs.jsonl")
    if not rows:
        raise RuntimeError(f"No rows found in {run_dir / 'routing_runs.jsonl'}")

    latest_sha = rows[-1]["catalog_sha256"]
    filtered = [r for r in rows if r["catalog_sha256"] == latest_sha]

    models: list[str] = []
    for r in filtered:
        if r["model_label"] not in models:
            models.append(r["model_label"])

    cases_order = (
        [c["id"] for c in suite["cases"]]
        if suite
        else sorted({r["case_id"] for r in filtered})
    )

    per_model: dict[str, dict[str, Any]] = {}
    for m in models:
        m_rows = [r for r in filtered if r["model_label"] == m]
        by_cat: dict[str, list[float]] = {"positive": [], "boundary": [], "negative": []}
        fp_cnt = 0
        neg_cnt = 0
        forb_cnt = 0
        for r in m_rows:
            cat = r.get("category", "positive")
            by_cat.setdefault(cat, []).append(float(r["score"]))
            if cat == "negative":
                neg_cnt += 1
                if r.get("false_positive"):
                    fp_cnt += 1
            if r.get("forbidden_hit"):
                forb_cnt += 1
        all_scores = [float(r["score"]) for r in m_rows]
        per_model[m] = {
            "n": len(m_rows),
            "overall_accuracy": round(sum(all_scores) / len(all_scores), 4) if all_scores else 0.0,
            "positive_recall": round(sum(by_cat["positive"]) / len(by_cat["positive"]), 4)
            if by_cat["positive"]
            else None,
            "boundary_accuracy": round(sum(by_cat["boundary"]) / len(by_cat["boundary"]), 4)
            if by_cat["boundary"]
            else None,
            "negative_specificity": round(sum(by_cat["negative"]) / len(by_cat["negative"]), 4)
            if by_cat["negative"]
            else None,
            "false_positive_rate": round(fp_cnt / neg_cnt, 4) if neg_cnt else 0.0,
            "forbidden_hits": forb_cnt,
        }

    case_cells: list[dict[str, Any]] = []
    for cid in cases_order:
        for m in models:
            sub = [r for r in filtered if r["case_id"] == cid and r["model_label"] == m]
            if not sub:
                continue
            mean_sc = round(sum(float(r["score"]) for r in sub) / len(sub), 3)
            picks = [",".join(r.get("selected_skills") or []) or "NONE" for r in sub]
            reasons = [r["reason"] for r in sub if not r.get("passed")]
            case_cells.append(
                {
                    "case_id": cid,
                    "category": sub[0].get("category", ""),
                    "model": m,
                    "n": len(sub),
                    "accuracy": mean_sc,
                    "picks": picks,
                    "failures": reasons,
                }
            )

    total_usd = round(sum(float(r.get("cost_usd", 0.0)) for r in rows), 4)
    lines = [
        "# Multi-Model Skill Routing & Trigger Precision Report",
        "",
        f"- **Generated:** {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%SZ')}",
        f"- **Catalog sha256:** `{latest_sha}`",
        f"- **Models:** {', '.join(f'`{m}`' for m in models)}",
        f"- **Total spend:** ${total_usd:.4f}",
        "",
        "## Per-Model Routing Summary",
        "",
        "| Model | Calls | Overall Acc | Positive Recall | Boundary Disambig | Negative Specificity | False-Positive Rate | Forbidden Hits |",
        "|---|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for m in models:
        pm = per_model[m]
        fmt = lambda v: f"{v * 100:.1f}%" if v is not None else "—"
        lines.append(
            f"| `{m}` | {pm['n']} | **{fmt(pm['overall_accuracy'])}** | {fmt(pm['positive_recall'])} | "
            f"{fmt(pm['boundary_accuracy'])} | {fmt(pm['negative_specificity'])} | "
            f"{fmt(pm['false_positive_rate'])} | {pm['forbidden_hits']} |"
        )

    failures_only = [c for c in case_cells if c["accuracy"] < 1.0]
    lines.extend(["", f"## Imperfect Cells (`{len(failures_only)}` / `{len(case_cells)}`)", ""])
    if not failures_only:
        lines.append("All `(case, model)` cells achieved **100.0%** routing accuracy.")
    else:
        lines.append("| Case | Category | Model | Acc | Picks | Failure Detail |")
        lines.append("|---|---|---|---:|---|---|")
        for c in failures_only:
            lines.append(
                f"| `{c['case_id']}` | {c['category']} | `{c['model']}` | {c['accuracy']:.2f} (n={c['n']}) | "
                f"`{' / '.join(c['picks'])}` | {'; '.join(c['failures'][:2])} |"
            )

    summary = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "catalog_sha256": latest_sha,
        "total_spend_usd": total_usd,
        "models": per_model,
        "cells": case_cells,
    }
    run_dir.mkdir(parents=True, exist_ok=True)
    (run_dir / "routing_summary.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    md_text = "\n".join(lines) + "\n"
    (run_dir / "ROUTING_SUMMARY.md").write_text(md_text, encoding="utf-8")
    print("\n" + md_text, flush=True)
    return summary


def cmd_run(args: argparse.Namespace) -> int:
    if args.max_usd >= 30.0 and not args.operator_approved_over_30:
        raise SystemExit("Refusing --max-usd >= 30.0 without --operator-approved-over-30.")
    matrix.register_model_specs(args.model_spec)
    models = [matrix.resolve_model(m.strip())[0] for m in args.models.split(",") if m.strip()]

    suite_path = Path(args.suite).resolve()
    suite = load_routing_suite(suite_path)
    plugins = suite.get("plugins") or DEFAULT_PLUGINS
    catalog = discover_skill_catalog(REPO_ROOT, plugins=plugins)
    catalog_text, catalog_sha = format_catalog(catalog)

    valid_by_alias: dict[str, str] = {}
    for item in catalog:
        valid_by_alias[item["name"]] = item["name"]
        valid_by_alias[item["slug"]] = item["name"]
        valid_by_alias[item["qualified"]] = item["name"]

    run_dir = Path(args.run_dir).resolve()
    run_dir.mkdir(parents=True, exist_ok=True)
    runs_file = run_dir / "routing_runs.jsonl"
    cache_root = Path(os.environ.get("BUDDY_EVAL_CACHE_DIR", str(Path.home() / ".cache" / "buddy-eval")))

    existing = matrix.read_jsonl(runs_file)
    prior_spend = sum(float(r.get("cost_usd", 0.0)) for r in existing)
    budget = matrix.BudgetTracker(max_usd=args.max_usd, initial_usd=prior_spend)
    done_keys = {(r["catalog_sha256"], r["model_label"], r["case_id"], int(r["rep"])) for r in existing}

    only_cases = {c.strip() for c in args.cases.split(",") if c.strip()} if args.cases else None
    cases = [c for c in suite["cases"] if not only_cases or c["id"] in only_cases]

    todo: list[tuple[str, dict[str, Any], int]] = []
    for rep in range(1, args.reps + 1):
        for m in models:
            for c in cases:
                if (catalog_sha, m, c["id"], rep) not in done_keys:
                    todo.append((m, c, rep))

    print(
        f"Routing matrix ({len(catalog)} live skills, sha={catalog_sha}): "
        f"{len(todo)} new calls ({len(done_keys)} cached), prior_spend=${prior_spend:.4f}",
        flush=True,
    )

    claude_sem = threading.Semaphore(args.claude_jobs)
    agy_sem = threading.Semaphore(args.agy_jobs)
    codex_sem = threading.Semaphore(args.codex_jobs)
    write_lock = threading.Lock()

    def eval_one(item: tuple[str, dict[str, Any], int]) -> dict[str, Any]:
        m, case, rep = item
        prompt = ROUTING_PROMPT_TEMPLATE.format(
            catalog_text=catalog_text,
            context_text=(case.get("context") or "Standard repository checkout.").strip(),
            user_message=case["user_message"].strip(),
        )
        budget.check_can_continue()
        _, driver, _ = matrix.resolve_model(m)
        sem = matrix._pick_sem(driver, claude_sem, agy_sem, codex_sem)
        with sem:
            budget.check_can_continue()
            last_err: Exception | None = None
            res: dict[str, Any] | None = None
            parsed: dict[str, Any] | None = None
            for _ in range(2):
                call_res = matrix.call_model(m, ROUTING_PREAMBLE, prompt, cache_root, timeout_secs=150)
                budget.add(call_res["cost_usd"])
                try:
                    parsed = extract_routing_json(call_res["response"])
                    res = call_res
                    break
                except Exception as exc:  # noqa: BLE001
                    last_err = exc
            if res is None or parsed is None:
                raise RuntimeError(f"Routing JSON parse failed twice ({m}, {case['id']}): {last_err}")

        scored = score_routing_prediction(case, parsed, valid_by_alias)
        row = {
            "ts": datetime.now(timezone.utc).isoformat(),
            "catalog_sha256": catalog_sha,
            "model_label": m,
            "canonical_model": res["canonical_model"],
            "driver": res["driver"],
            "case_id": case["id"],
            "category": case.get("category", "positive"),
            "rep": rep,
            "response": res["response"],
            "selected_skills": scored["selected_skills"],
            "lens": scored["lens"],
            "score": scored["score"],
            "passed": scored["passed"],
            "false_positive": scored["false_positive"],
            "false_negative": scored["false_negative"],
            "forbidden_hit": scored["forbidden_hit"],
            "reason": scored["reason"],
            "cost_usd": res["cost_usd"],
            "duration_seconds": res["duration_seconds"],
        }
        with write_lock:
            with runs_file.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps(row, ensure_ascii=False) + "\n")
        print(
            f"  [route] model={m} case={case['id']} rep={rep} picks={row['selected_skills']} "
            f"score={row['score']:.0f} ({row['reason']}) spent=${budget.spent_usd:.3f}",
            flush=True,
        )
        return row

    if todo:
        max_w = max(args.claude_jobs + args.agy_jobs + args.codex_jobs, 4)
        with ThreadPoolExecutor(max_workers=max_w) as pool:
            futs = [pool.submit(eval_one, t) for t in todo]
            for fut in as_completed(futs):
                fut.result()

    generate_routing_report(run_dir, suite)
    return 0


def cmd_report(args: argparse.Namespace) -> int:
    suite = load_routing_suite(Path(args.suite).resolve()) if args.suite else None
    generate_routing_report(Path(args.run_dir).resolve(), suite)
    return 0


def compare_routing_summaries(
    base: dict[str, Any],
    cand: dict[str, Any],
    max_accuracy_drop: float = 0.05,
    max_fp_increase: float = 0.10,
) -> dict[str, Any]:
    regressions: list[str] = []
    rows: list[dict[str, Any]] = []
    shared_models = sorted(set((base.get("models") or {}).keys()) & set((cand.get("models") or {}).keys()))
    for m in shared_models:
        bm = base["models"][m]
        cm = cand["models"][m]
        acc_d = round(cm["overall_accuracy"] - bm["overall_accuracy"], 4)
        fp_d = round(cm["false_positive_rate"] - bm["false_positive_rate"], 4)
        forb = int(cm.get("forbidden_hits", 0))
        if acc_d < -max_accuracy_drop:
            regressions.append(f"{m}: overall_accuracy dropped {acc_d * 100:+.1f}%")
        if fp_d > max_fp_increase:
            regressions.append(f"{m}: false_positive_rate rose {fp_d * 100:+.1f}%")
        if forb > int(bm.get("forbidden_hits", 0)):
            regressions.append(f"{m}: forbidden_hits increased to {forb}")
        rows.append({"model": m, "accuracy_delta": acc_d, "fp_delta": fp_d, "cand_forbidden_hits": forb})
    return {"passed": len(regressions) == 0, "regressions": regressions, "models": rows}


def cmd_compare(args: argparse.Namespace) -> int:
    b_path = Path(args.baseline).expanduser().resolve()
    c_path = Path(args.candidate).expanduser().resolve()
    if b_path.is_dir():
        b_path = b_path / "routing_summary.json"
    if c_path.is_dir():
        c_path = c_path / "routing_summary.json"
    res = compare_routing_summaries(
        json.loads(b_path.read_text(encoding="utf-8")),
        json.loads(c_path.read_text(encoding="utf-8")),
        max_accuracy_drop=args.max_accuracy_drop,
        max_fp_increase=args.max_fp_increase,
    )
    print(json.dumps(res, indent=2), flush=True)
    return 0 if res["passed"] else 2


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Multi-model skill routing & trigger precision benchmark.")
    sub = p.add_subparsers(dest="cmd", required=True)

    pr = sub.add_parser("run", help="Run routing precision benchmark across models.")
    pr.add_argument("suite", nargs="?", default=str(REPO_ROOT / "eval" / "routing" / "suite.yaml"))
    pr.add_argument("--run-dir", required=True)
    pr.add_argument("--models", default=",".join(matrix.DEFAULT_MODELS))
    pr.add_argument("--model-spec", action="append", default=[])
    pr.add_argument("--reps", type=int, default=1)
    pr.add_argument("--cases", default="")
    pr.add_argument("--claude-jobs", type=int, default=8)
    pr.add_argument("--agy-jobs", type=int, default=6)
    pr.add_argument("--codex-jobs", type=int, default=6)
    pr.add_argument("--max-usd", type=float, default=15.0)
    pr.add_argument("--operator-approved-over-30", action="store_true")
    pr.set_defaults(func=cmd_run)

    prep = sub.add_parser("report", help="Regenerate ROUTING_SUMMARY.md from routing_runs.jsonl.")
    prep.add_argument("run_dir")
    prep.add_argument("--suite", default=str(REPO_ROOT / "eval" / "routing" / "suite.yaml"))
    prep.set_defaults(func=cmd_report)

    pc = sub.add_parser("compare", help="Compare candidate routing_summary.json against baseline.")
    pc.add_argument("baseline")
    pc.add_argument("candidate")
    pc.add_argument("--max-accuracy-drop", type=float, default=0.05)
    pc.add_argument("--max-fp-increase", type=float, default=0.10)
    pc.set_defaults(func=cmd_compare)
    return p


def main() -> int:
    args = build_parser().parse_args()
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
