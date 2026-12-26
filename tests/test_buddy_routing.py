"""Unit tests for eval/scripts/routing.py live frontmatter discovery, JSON extraction,
deterministic routing scoring, and baseline drift comparison (no live LLM calls).
"""

from __future__ import annotations

import json
from pathlib import Path
import sys

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = REPO_ROOT / "eval" / "scripts"
sys.path.insert(0, str(SCRIPTS_DIR))

import routing  # noqa: E402


def test_discover_skill_catalog_loads_every_live_skill():
    catalog = routing.discover_skill_catalog(REPO_ROOT)
    names = {c["name"] for c in catalog}
    # The plugins of this repository, not a fixed count: a new skill must not turn this red.
    on_disk = [p for p in REPO_ROOT.glob("*/skills/*/SKILL.md")]
    assert len(catalog) == len(on_disk) >= 25
    for expected in (
        "prompt-hamsa",
        "data-leakage-snow-pheasant",
        "box-layout",
        "researcher-mcp",
        "explain",
        "sdd-flow",
        "coordinating-sessions",
    ):
        assert expected in names


def test_extract_and_score_routing_predictions():
    catalog = routing.discover_skill_catalog(REPO_ROOT)
    aliases = {}
    for c in catalog:
        aliases[c["name"]] = c["name"]
        aliases[c["qualified"]] = c["name"]

    # 1. Positive case with required lens + plugin-qualified name normalization
    pos_case = {
        "id": "pos-pheasant",
        "category": "positive",
        "accept_any_of": ["data-leakage-snow-pheasant"],
        "expected_lens": "llm",
    }
    raw = 'Load snow pheasant for benchmark leakage.\n```json\n{"selected_skills": ["buddy:data-leakage-snow-pheasant"], "lens": "llm"}\n```'
    parsed = routing.extract_routing_json(raw)
    res_ok = routing.score_routing_prediction(pos_case, parsed, aliases)
    assert res_ok["passed"] is True
    assert res_ok["selected_skills"] == ["data-leakage-snow-pheasant"]

    # Wrong lens fails
    res_bad_lens = routing.score_routing_prediction(
        pos_case, {"selected_skills": ["data-leakage-snow-pheasant"], "lens": "classic"}, aliases
    )
    assert res_bad_lens["passed"] is False

    # 2. Boundary case with forbidden direct-load skill (`researcher-mcp`)
    bnd_case = {
        "id": "bnd-research",
        "category": "boundary",
        "accept_any_of": ["research-web"],
        "forbidden_skills": ["researcher-mcp", "research-subagent"],
    }
    res_forb = routing.score_routing_prediction(
        bnd_case, {"selected_skills": ["research-web", "researcher-mcp"], "lens": None}, aliases
    )
    assert res_forb["passed"] is False
    assert res_forb["forbidden_hit"] is True

    # 3. Negative case tracks false-positive over-triggering
    neg_case = {"id": "neg-jq", "category": "negative", "expect_none": True}
    assert routing.score_routing_prediction(neg_case, {"selected_skills": [], "lens": None}, aliases)["passed"] is True
    fp = routing.score_routing_prediction(neg_case, {"selected_skills": ["docs-lotus-frog"], "lens": None}, aliases)
    assert fp["passed"] is False
    assert fp["false_positive"] is True


def test_generate_and_compare_routing_reports(tmp_path: Path):
    rows = [
        {
            "catalog_sha256": "abc123",
            "model_label": "sonnet-5.6",
            "case_id": "pos-1",
            "category": "positive",
            "rep": 1,
            "selected_skills": ["prompt-hamsa"],
            "score": 1.0,
            "passed": True,
            "false_positive": False,
            "false_negative": False,
            "forbidden_hit": False,
            "reason": "OK",
            "cost_usd": 0.01,
        },
        {
            "catalog_sha256": "abc123",
            "model_label": "sonnet-5.6",
            "case_id": "neg-1",
            "category": "negative",
            "rep": 1,
            "selected_skills": [],
            "score": 1.0,
            "passed": True,
            "false_positive": False,
            "false_negative": False,
            "forbidden_hit": False,
            "reason": "OK",
            "cost_usd": 0.01,
        },
    ]
    (tmp_path / "routing_runs.jsonl").write_text("\n".join(json.dumps(r) for r in rows) + "\n")
    summary = routing.generate_routing_report(tmp_path)
    assert summary["models"]["sonnet-5.6"]["overall_accuracy"] == 1.0
    assert summary["models"]["sonnet-5.6"]["false_positive_rate"] == 0.0
    assert (tmp_path / "ROUTING_SUMMARY.md").is_file()

    regressed = json.loads(json.dumps(summary))
    regressed["models"]["sonnet-5.6"]["overall_accuracy"] = 0.80
    regressed["models"]["sonnet-5.6"]["false_positive_rate"] = 0.25
    cmp_res = routing.compare_routing_summaries(summary, regressed)
    assert cmp_res["passed"] is False
    assert len(cmp_res["regressions"]) == 2
