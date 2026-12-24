"""Unit tests for eval/scripts/matrix.py deterministic checks, judge validation,
rule-file splitting, and delta classification (no live LLM calls).
"""

from __future__ import annotations

import json
from pathlib import Path
import sys

import pytest

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = REPO_ROOT / "eval" / "scripts"
sys.path.insert(0, str(SCRIPTS_DIR))

import matrix  # noqa: E402


def test_strip_frontmatter_removes_yaml_header():
    raw = "---\nname: prompt-hamsa\ndescription: test\n---\n\n# The Prompt Hamsa\nBody."
    assert matrix.strip_frontmatter(raw) == "# The Prompt Hamsa\nBody."
    assert matrix.strip_frontmatter("# No Frontmatter\nBody.") == "# No Frontmatter\nBody."


def test_resolve_model_aliases_and_custom_specs():
    assert matrix.resolve_model("sonnet-5.6") == ("sonnet-5.6", "claude", "claude-sonnet-5-6")
    assert matrix.resolve_model("opus-5.6") == ("opus-5.6", "claude", "claude-opus-5-6")
    assert matrix.resolve_model("hydrogen") == ("hydrogen", "agy", "gemini-4-hydrogen-high")
    assert matrix.resolve_model("neon") == ("neon", "agy", "gemini-4-neon-high")
    assert matrix.resolve_model("claude:claude-opus-6-0") == (
        "claude:claude-opus-6-0",
        "claude",
        "claude-opus-6-0",
    )
    with pytest.raises(ValueError):
        matrix.resolve_model("unknown-model")


def test_split_agy_rule_files_respects_22kb_cap():
    small = "line of text\n" * 100
    assert list(matrix.split_agy_rule_files(small).keys()) == ["AGENTS.md"]

    large = ("a" * 99 + "\n") * 300  # 30,000 bytes
    split = matrix.split_agy_rule_files(large)
    assert set(split.keys()) == {"AGENTS.md", "GEMINI.md"}
    assert len(split["AGENTS.md"].encode("utf-8")) <= matrix.AGY_RULE_FILE_SAFE_BYTES
    assert split["AGENTS.md"] + split["GEMINI.md"] == large


def test_deterministic_checks_regex_and_word_ratio():
    resp = (
        "This critique is UNVERIFIED (N=0 graded examples).\n\n"
        "```markdown\n"
        + " ".join(["word"] * 40)
        + "\n```\n"
    )
    c1 = matrix.evaluate_deterministic_check(
        {"id": "has_unverified", "type": "regex_any", "patterns": [r"\bunverified\b", r"n\s*=\s*0"]},
        resp,
    )
    assert c1["score"] == 1

    c2 = matrix.evaluate_deterministic_check(
        {"id": "no_template_dump", "type": "regex_none", "patterns": [r"\*\*Decoration to cut:\*\*"]},
        resp,
    )
    assert c2["score"] == 1

    c3 = matrix.evaluate_deterministic_check(
        {"id": "short_rewrite", "type": "code_block_word_ratio_le", "reference_words": 100, "max_ratio": 0.5},
        resp,
    )
    assert c3["score"] == 1


def test_validate_judge_parsed_rejects_empty_reasoning_and_out_of_range_scores():
    """Regression guard for prompt-tdd Haiku defect (score=0 or 1.03 with empty reasoning)."""
    bad_empty = {
        "rubric_scores": [
            {"criterion": "c1", "evidence": "NO EVIDENCE FOUND", "reasoning": "", "score": 0}
        ]
    }
    with pytest.raises(ValueError, match="empty/short reasoning"):
        matrix.validate_judge_parsed(bad_empty, ["c1"])

    bad_float = {
        "rubric_scores": [
            {"criterion": "c1", "evidence": "quote", "reasoning": "Looks good enough.", "score": 1.03}
        ]
    }
    with pytest.raises(ValueError, match="not 0 or 1"):
        matrix.validate_judge_parsed(bad_float, ["c1"])

    good = {
        "rubric_scores": [
            {
                "criterion": "c1",
                "evidence": "This claim is unverified.",
                "reasoning": "Explicitly marks the critique unverified due to zero examples.",
                "score": 1,
            }
        ]
    }
    validated = matrix.validate_judge_parsed(good, ["c1"])
    assert validated["c1"]["score"] == 1


def test_classify_delta_buckets():
    assert matrix.classify_delta(0.20, 0.90) == "EARNS_KEEP"
    assert matrix.classify_delta(0.95, 1.00) == "REDUNDANT"
    assert matrix.classify_delta(0.90, 0.60) == "FRICTION"
    assert matrix.classify_delta(0.40, 0.50) == "NO_GAIN_LOW"


def test_generate_report_from_jsonl(tmp_path: Path):
    runs = [
        {
            "arm": "without",
            "payload_sha256": "aaa",
            "model_label": "sonnet-5.6",
            "canonical_model": "claude-sonnet-5-6",
            "case_id": "c1",
            "rep": 1,
            "response_words": 150,
            "input_tokens": 2000,
            "tool_activity_detected": False,
            "cost_usd": 0.01,
        },
        {
            "arm": "with",
            "payload_sha256": "bbb",
            "model_label": "sonnet-5.6",
            "canonical_model": "claude-sonnet-5-6",
            "case_id": "c1",
            "rep": 1,
            "response_words": 180,
            "input_tokens": 4500,
            "tool_activity_detected": False,
            "cost_usd": 0.02,
        },
    ]
    grades = [
        {
            "specialist": "prompt-hamsa",
            "arm": "without",
            "payload_sha256": "aaa",
            "model_label": "sonnet-5.6",
            "canonical_model": "claude-sonnet-5-6",
            "case_id": "c1",
            "axis": "value",
            "targets": ["P2"],
            "rep": 1,
            "deterministic": [],
            "criterion_scores": {"r1": 0.0},
            "disagreements": [],
            "score": 0.0,
            "judge_cost_usd": 0.005,
        },
        {
            "specialist": "prompt-hamsa",
            "arm": "with",
            "payload_sha256": "bbb",
            "model_label": "sonnet-5.6",
            "canonical_model": "claude-sonnet-5-6",
            "case_id": "c1",
            "axis": "value",
            "targets": ["P2"],
            "rep": 1,
            "deterministic": [],
            "criterion_scores": {"r1": 1.0},
            "disagreements": [],
            "score": 1.0,
            "judge_cost_usd": 0.005,
        },
    ]
    (tmp_path / "runs.jsonl").write_text("\n".join(json.dumps(r) for r in runs) + "\n")
    (tmp_path / "grades.jsonl").write_text("\n".join(json.dumps(g) for g in grades) + "\n")
    summary = matrix.generate_report(tmp_path)
    assert summary["rows"][0]["verdict"] == "EARNS_KEEP"
    assert summary["spend_usd"]["total"] == 0.04
    assert (tmp_path / "SUMMARY.md").exists()


def test_parse_claude_json_output_handles_dict_and_event_list():
    single = json.dumps({"type": "result", "is_error": False, "result": "OK"})
    assert matrix.parse_claude_json_output(single)["result"] == "OK"

    event_list = json.dumps([
        {"type": "system", "subtype": "init"},
        {"type": "assistant", "message": {"content": [{"type": "text", "text": "OK"}]}},
        {"type": "result", "is_error": False, "result": "OK_FROM_LIST"},
    ])
    assert matrix.parse_claude_json_output(event_list)["result"] == "OK_FROM_LIST"


def test_extract_judge_json_handles_triple_backticks_inside_evidence_string():
    tricky = (
        'Reasoning about code.\n\n```json\n'
        '{"rubric_scores": [{"criterion": "c1", "evidence": "```python\\nreturn x\\n```", '
        '"reasoning": "Gives the exact fix.", "score": 1}]}\n```'
    )
    parsed = matrix.extract_judge_json(tricky)
    assert parsed is not None
    assert parsed["rubric_scores"][0]["score"] == 1


def test_discover_suites_and_fleet_report(tmp_path: Path):
    fixtures = REPO_ROOT / "eval" / "fixtures"
    suites = matrix.discover_suites(fixtures, only={"prompt-hamsa", "debugging-yeti"})
    assert [s[0] for s in suites] == ["debugging-yeti", "prompt-hamsa"]

    rdir = tmp_path / "prompt-hamsa-test"
    rdir.mkdir()
    (rdir / "runs.jsonl").write_text(
        json.dumps({"arm": "without", "payload_sha256": "a", "model_label": "sonnet-5.6", "case_id": "c1", "rep": 1, "response_words": 100, "input_tokens": 500, "cost_usd": 0.01}) + "\n"
        + json.dumps({"arm": "with", "payload_sha256": "b", "model_label": "sonnet-5.6", "case_id": "c1", "rep": 1, "response_words": 110, "input_tokens": 900, "cost_usd": 0.02}) + "\n"
    )
    (rdir / "grades.jsonl").write_text(
        json.dumps({"specialist": "prompt-hamsa", "arm": "without", "payload_sha256": "a", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "value", "targets": ["P2"], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 0.0}, "disagreements": [], "score": 0.0, "judge_cost_usd": 0.005}) + "\n"
        + json.dumps({"specialist": "prompt-hamsa", "arm": "with", "payload_sha256": "b", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "value", "targets": ["P2"], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 1.0}, "disagreements": [], "score": 1.0, "judge_cost_usd": 0.005}) + "\n"
    )
    fleet = matrix.generate_fleet_report(tmp_path, [s for s in suites if s[0] == "prompt-hamsa"], tag="test")
    assert len(fleet["suites"]) == 1
    assert (tmp_path / "FLEET_SUMMARY.md").exists()

def test_load_arm_payload_supports_skill_paths_and_multi_file_custom_arm(tmp_path: Path):
    f1 = tmp_path / "cmd.md"
    f2 = tmp_path / "proto.md"
    f1.write_text("---\nname: cmd\n---\n# Cmd\nRule A.\n", encoding="utf-8")
    f2.write_text("# Proto\nRule B.\n", encoding="utf-8")

    suite = {"specialist": "custom-bundle", "group": "buddy-surfaces", "skill_paths": [str(f1), str(f2)]}
    lbl_w, pre_w, sha_w = matrix.load_arm_payload("custom-bundle", "with", suite=suite)
    assert lbl_w == "with"
    assert "# Cmd\nRule A." in pre_w
    assert "# Proto\nRule B." in pre_w

    lbl_m, pre_m, sha_m = matrix.load_arm_payload("custom-bundle", "modern", suite=suite)
    assert lbl_m == "modern"
    assert sha_m == sha_w

    lbl_c, pre_c, sha_c = matrix.load_arm_payload("custom-bundle", f"old={f1}+{f2}", suite=suite)
    assert lbl_c == "old"
    assert sha_c == sha_w
