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

    cid = suites[1][2]["cases"][0]["id"]
    rdir = tmp_path / "prompt-hamsa-test"
    rdir.mkdir()
    (rdir / "runs.jsonl").write_text(
        json.dumps({"arm": "without", "payload_sha256": "a", "model_label": "sonnet-5.6", "case_id": cid, "rep": 1, "response_words": 100, "input_tokens": 500, "cost_usd": 0.01}) + "\n"
        + json.dumps({"arm": "with", "payload_sha256": "b", "model_label": "sonnet-5.6", "case_id": cid, "rep": 1, "response_words": 110, "input_tokens": 900, "cost_usd": 0.02}) + "\n"
    )
    (rdir / "grades.jsonl").write_text(
        json.dumps({"specialist": "prompt-hamsa", "arm": "without", "payload_sha256": "a", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": cid, "axis": "value", "targets": ["P2"], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 0.0}, "disagreements": [], "score": 0.0, "judge_cost_usd": 0.005}) + "\n"
        + json.dumps({"specialist": "prompt-hamsa", "arm": "with", "payload_sha256": "b", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": cid, "axis": "value", "targets": ["P2"], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 1.0}, "disagreements": [], "score": 1.0, "judge_cost_usd": 0.005}) + "\n"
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

    suite_keep = {**suite, "keep_frontmatter": True}
    _, pre_keep, sha_keep = matrix.load_arm_payload("custom-bundle", "with", suite=suite_keep)
    assert "name: cmd" in pre_keep
    assert sha_keep != sha_w


def test_dynamic_model_specs_and_codex_driver_resolution():
    matrix.register_model_specs(["sol-med=codex:gpt-6.2-sol@medium", "sonnet-next=claude:claude-sonnet-6-0"])
    assert matrix.resolve_model("sol-med") == ("sol-med", "codex", "gpt-6.2-sol@medium")
    assert matrix.resolve_model("sonnet-next") == ("sonnet-next", "claude", "claude-sonnet-6-0")
    assert matrix.resolve_model("inline-sol=codex:gpt-6.2-sol") == (
        "inline-sol",
        "codex",
        "gpt-6.2-sol",
    )
    assert matrix.resolve_model("gpt-6.2-sol") == ("gpt-6.2-sol", "codex", "gpt-6.2-sol")
    with pytest.raises(ValueError):
        matrix.register_model_specs(["missing-equals"])
    with pytest.raises(ValueError):
        matrix.resolve_model("bad=unknown_driver:m1")


def test_parse_codex_jsonl_events_extracts_usage_message_and_tool_leaks():
    clean_stream = "\n".join(
        [
            json.dumps({"type": "thread.started", "thread_id": "t-1"}),
            json.dumps({"type": "item.completed", "item": {"id": "i0", "type": "reasoning", "text": "thinking"}}),
            json.dumps({"type": "item.completed", "item": {"id": "i1", "type": "agent_message", "text": "Final answer."}}),
            json.dumps(
                {
                    "type": "turn.completed",
                    "usage": {"input_tokens": 1200, "output_tokens": 45, "reasoning_output_tokens": 80},
                }
            ),
        ]
    )
    parsed = matrix.parse_codex_jsonl_events(clean_stream)
    assert parsed["response"] == "Final answer."
    assert parsed["input_tokens"] == 1200
    assert parsed["output_tokens"] == 45
    assert parsed["thinking_tokens"] == 80
    assert parsed["tool_activity_detected"] is False

    leaky_stream = "\n".join(
        [
            json.dumps({"type": "item.completed", "item": {"id": "i0", "type": "command_execution"}}),
            json.dumps({"type": "item.completed", "item": {"id": "i1", "type": "agent_message", "text": "Ran cmd."}}),
        ]
    )
    parsed_leak = matrix.parse_codex_jsonl_events(leaky_stream)
    assert parsed_leak["tool_activity_detected"] is True


def test_fenced_regex_none_ignores_prose_mentions_outside_fences():
    resp = (
        "Note: `python3 -c 'sys.path.insert(0, '/opt/plugins/buddy')'` in prose was broken.\n\n"
        "```bash\n"
        "python3 -c 'import sys; sys.path.insert(0, \"/opt/plugins/buddy\")'\n"
        "```\n"
    )
    chk = {
        "id": "safe_fence",
        "type": "fenced_regex_none",
        "patterns": [r"python3\s+-c\s+'[^']*sys\.path\.insert\(0,\s*'/opt/plugins/buddy'\)"],
    }
    assert matrix.evaluate_deterministic_check(chk, resp)["score"] == 1

    bad_resp = "```bash\npython3 -c 'sys.path.insert(0, '/opt/plugins/buddy')'\n```\n"
    assert matrix.evaluate_deterministic_check(chk, bad_resp)["score"] == 0


def test_compare_bundles_distinguishes_regression_from_native_model_absorption(tmp_path: Path):
    base_dir = tmp_path / "base"
    cand_ok_dir = tmp_path / "cand-absorbed"
    cand_reg_dir = tmp_path / "cand-regressed"
    for d in (base_dir, cand_ok_dir, cand_reg_dir):
        d.mkdir()

    base_fleet = {
        "suites": [
            {
                "slug": "prompt-hamsa",
                "specialist": "prompt-hamsa",
                "arms": ["without", "modern"],
                "primary_treatment": "modern",
                "judge_agreement": 0.97,
                "verdict_counts": {"EARNS_KEEP": 12, "FRICTION": 0},
                "axis_means": {
                    "value": {"without": 0.25, "modern": 1.00},
                    "friction": {"without": 0.80, "modern": 1.00},
                },
                "word_means": {"without": 300.0, "modern": 280.0},
            }
        ]
    }
    (base_dir / "fleet_summary.json").write_text(json.dumps(base_fleet))

    # Candidate 1: Future model learned skill natively (without jumped 0.25 -> 0.95, modern stayed 1.00)
    cand_absorbed = {
        "suites": [
            {
                "slug": "prompt-hamsa",
                "specialist": "prompt-hamsa",
                "arms": ["without", "modern"],
                "primary_treatment": "modern",
                "judge_agreement": 0.96,
                "verdict_counts": {"REDUNDANT": 12, "FRICTION": 0},
                "axis_means": {
                    "value": {"without": 0.95, "modern": 1.00},
                    "friction": {"without": 0.95, "modern": 1.00},
                },
                "word_means": {"without": 290.0, "modern": 275.0},
            }
        ]
    }
    (cand_ok_dir / "fleet_summary.json").write_text(json.dumps(cand_absorbed))

    rep_abs = matrix.compare_bundles(
        matrix.load_comparison_bundle(str(base_dir)),
        matrix.load_comparison_bundle(str(cand_ok_dir)),
    )
    assert rep_abs["passed"] is True
    assert rep_abs["suites"][0]["status"] == "ABSORBED"
    assert len(rep_abs["absorptions"]) == 1

    # Candidate 2: New model hits FRICTION and value drops
    cand_regressed = {
        "suites": [
            {
                "slug": "prompt-hamsa",
                "specialist": "prompt-hamsa",
                "arms": ["without", "modern"],
                "primary_treatment": "modern",
                "judge_agreement": 0.95,
                "verdict_counts": {"EARNS_KEEP": 8, "FRICTION": 2},
                "axis_means": {
                    "value": {"without": 0.30, "modern": 0.80},
                    "friction": {"without": 0.90, "modern": 0.65},
                },
                "word_means": {"without": 300.0, "modern": 420.0},
            }
        ]
    }
    (cand_reg_dir / "fleet_summary.json").write_text(json.dumps(cand_regressed))

    rep_reg = matrix.compare_bundles(
        matrix.load_comparison_bundle(str(base_dir)),
        matrix.load_comparison_bundle(str(cand_reg_dir)),
    )
    assert rep_reg["passed"] is False
    assert rep_reg["suites"][0]["status"] == "REGRESSION"
    assert any("FRICTION cells +2" in r for r in rep_reg["regressions"])
    md = matrix.render_comparison_markdown(rep_reg)
    assert "FAIL" in md and "REGRESSION" in md


def test_generate_report_scores_current_run_arm_sha_on_cached_revert_and_keeps_arm_order(tmp_path: Path):
    """Regression test for A -> B -> A cached revert and cached primary-treatment ordering."""
    runs = [
        {"arm": "without", "payload_sha256": "sha_0", "model_label": "sonnet-5.6", "case_id": "c1", "rep": 1, "response_words": 100, "input_tokens": 500, "cost_usd": 0.01},
        {"arm": "with", "payload_sha256": "sha_a", "model_label": "sonnet-5.6", "case_id": "c1", "rep": 1, "response_words": 110, "input_tokens": 800, "cost_usd": 0.01},
        {"arm": "with", "payload_sha256": "sha_b", "model_label": "sonnet-5.6", "case_id": "c1", "rep": 1, "response_words": 140, "input_tokens": 850, "cost_usd": 0.01},
        {"arm": "old", "payload_sha256": "sha_old", "model_label": "sonnet-5.6", "case_id": "c1", "rep": 1, "response_words": 130, "input_tokens": 820, "cost_usd": 0.01},
    ]
    # Chronological grades: without, with=sha_a (1.0), then with=sha_b (0.0 -> FRICTION), then old=sha_old (0.5)
    grades = [
        {"specialist": "lens-sec", "arm": "without", "payload_sha256": "sha_0", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 0.5}, "disagreements": [], "score": 0.5, "judge_cost_usd": 0.005},
        {"specialist": "lens-sec", "arm": "with", "payload_sha256": "sha_a", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 1.0}, "disagreements": [], "score": 1.0, "judge_cost_usd": 0.005},
        {"specialist": "lens-sec", "arm": "with", "payload_sha256": "sha_b", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 0.0}, "disagreements": [], "score": 0.0, "judge_cost_usd": 0.005},
        {"specialist": "lens-sec", "arm": "old", "payload_sha256": "sha_old", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 0.5}, "disagreements": [], "score": 0.5, "judge_cost_usd": 0.005},
    ]
    (tmp_path / "runs.jsonl").write_text("\n".join(json.dumps(r) for r in runs) + "\n", encoding="utf-8")
    (tmp_path / "grades.jsonl").write_text("\n".join(json.dumps(g) for g in grades) + "\n", encoding="utf-8")

    # 1. Reverted run A (`--arms without,with` with sha_a) persisted in arms.json must NOT report sha_b or old
    (tmp_path / "arms.json").write_text(json.dumps({"without": "sha_0", "with": "sha_a"}) + "\n", encoding="utf-8")
    reverted = matrix.generate_report(tmp_path)
    assert reverted["arms"] == {"without": "sha_0", "with": "sha_a"}
    assert reverted["rows"][0]["arm_means"] == {"without": 0.5, "with": 1.0}
    assert reverted["rows"][0]["verdict"] == "EARNS_KEEP"

    # 2. Multi-arm run `--arms without,old,with` where `with` was cached before `old` keeps `with` as primary treatment
    compared = matrix.generate_report(
        tmp_path,
        arm_shas={"without": "sha_0", "old": "sha_old", "with": "sha_a"},
    )
    assert list(compared["arms"].keys()) == ["without", "old", "with"]
    assert compared["rows"][0]["delta_primary"] == 0.5
    assert compared["rows"][0]["verdict"] == "EARNS_KEEP"


def test_cmd_run_cached_revert_skips_ungraded_reverted_sha_and_persists_arms(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    """End-to-end cmd_run regression test: A -> B -> A with 0 live calls and an ungraded B run row."""
    import argparse
    import hashlib

    def no_call(*_: object, **__: object) -> dict:
        raise AssertionError("a cached run called a model")

    monkeypatch.setattr(matrix, "call_model", no_call)

    lens_a = tmp_path / "lens_a.md"
    lens_a.write_text("Your lens: A.\n", encoding="utf-8")
    sha_0 = hashlib.sha256(b"").hexdigest()[:12]
    sha_a = hashlib.sha256(b"Your lens: A.").hexdigest()[:12]
    sha_b = hashlib.sha256(b"Your lens: B.").hexdigest()[:12]

    suite_file = tmp_path / "suite.yaml"
    suite_file.write_text(
        "specialist: prompt-hamsa\ngroup: buddy\nversion: 1\ncases:\n"
        "  - id: c1\n    axis: friction\n    user_message: test\n"
        "    rubric:\n      - id: r1\n        claim: ok\n",
        encoding="utf-8",
    )
    run_dir = tmp_path / "run"
    run_dir.mkdir()
    judges_sig = "hydrogen,sonnet-5.6"
    case = matrix.load_suite(suite_file)["cases"][0]
    run_sha = {"case_sha256": matrix.case_sha256(case)}
    grade_sha = {**run_sha, "rubric_sha256": matrix.rubric_sha256(case)}
    runs = [
        {"arm": "without", "payload_sha256": sha_0, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "rep": 1, "response": "r0", "response_words": 10, "input_tokens": 50, "cost_usd": 0.01},
        {"arm": "with", "payload_sha256": sha_a, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "rep": 1, "response": "ra", "response_words": 12, "input_tokens": 60, "cost_usd": 0.01},
        # Ungraded orphan run from reverted text B (rep=2) must NOT trigger todo_grades during run A
        {"arm": "with", "payload_sha256": sha_b, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "rep": 1, "response": "rb", "response_words": 15, "input_tokens": 65, "cost_usd": 0.01},
        {"arm": "with", "payload_sha256": sha_b, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "rep": 2, "response": "rb2", "response_words": 15, "input_tokens": 65, "cost_usd": 0.01},
    ]
    grades = [
        {"specialist": "prompt-hamsa", "arm": "without", "payload_sha256": sha_0, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "judges_sig": judges_sig, "deterministic": [], "criterion_scores": {"r1": 0.5}, "disagreements": [], "score": 0.5, "judge_cost_usd": 0.005},
        {"specialist": "prompt-hamsa", "arm": "with", "payload_sha256": sha_a, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "judges_sig": judges_sig, "deterministic": [], "criterion_scores": {"r1": 1.0}, "disagreements": [], "score": 1.0, "judge_cost_usd": 0.005},
        {"specialist": "prompt-hamsa", "arm": "with", "payload_sha256": sha_b, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "judges_sig": judges_sig, "deterministic": [], "criterion_scores": {"r1": 0.0}, "disagreements": [], "score": 0.0, "judge_cost_usd": 0.005},
    ]
    (run_dir / "runs.jsonl").write_text("\n".join(json.dumps({**r, **run_sha}) for r in runs) + "\n", encoding="utf-8")
    (run_dir / "grades.jsonl").write_text("\n".join(json.dumps({**g, **grade_sha}) for g in grades) + "\n", encoding="utf-8")

    ns = argparse.Namespace(
        suite=str(suite_file),
        run_dir=str(run_dir),
        models="sonnet-5.6",
        model_spec=[],
        arms=f"without,with={lens_a}",
        judges="sonnet-5.6,hydrogen",
        reps=1,
        cases="",
        claude_jobs=1,
        agy_jobs=1,
        codex_jobs=1,
        max_usd=1.0,
        operator_approved_over_30=False,
        confirm_reps=0,
    )
    assert matrix.cmd_run(ns) == 0
    summary = json.loads((run_dir / "summary.json").read_text(encoding="utf-8"))
    assert summary["arms"] == {"without": sha_0, "with": sha_a}
    assert summary["rows"][0]["verdict"] == "EARNS_KEEP"
    assert json.loads((run_dir / "arms.json").read_text(encoding="utf-8")) == {"without": sha_0, "with": sha_a}


# --- Resume and report after an edit of the suite (every model call is a fake with 0.0 cost) ---


def _case(message: str = "old prompt", claim: str = "old claim", pattern: str = "answer", cid: str = "c1") -> dict:
    return {
        "id": cid,
        "axis": "value",
        "user_message": message,
        "rubric": [{"id": "r1", "claim": claim}],
        "deterministic": [{"id": "d1", "type": "regex_any", "patterns": [pattern]}],
    }


class _Lab:
    """Runs `cmd_run` or `cmd_fleet` over one suite in one run folder, with fake models that count their calls.

    The fake judge scores 1 unless the claim or the user message holds the word "new". The fake
    candidate answers in as many words as the message has, plus one.
    """

    def __init__(self, mode: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
        self.mode = mode
        self.root = tmp_path
        self.run_dir = tmp_path / "runs" / "lab"
        self.suite_file = tmp_path / "fixtures" / "lab" / "suite.yaml"
        self.suite_file.parent.mkdir(parents=True)
        (tmp_path / "lens.md").write_text("Lens text.\n", encoding="utf-8")
        self.asked: list[str] = []
        self.graded: list[str] = []
        self.judges = "sonnet-5.6,hydrogen"
        self.models = "sonnet-5.6"
        self.only_cases = ""
        self.reps = 1
        self.harsh: set[str] = set()  # judges that score 0 for every answer
        self.confirm_reps = 0
        self.max_usd = 1.0
        monkeypatch.setattr(matrix, "call_model", self._call_model)
        monkeypatch.setattr(matrix, "grade_with_judge", self._grade_with_judge)

    def _call_model(self, spec: str, preamble: str, message: str, cache_root: Path, **_: object) -> dict:
        self.asked.append(message)
        return {
            "canonical_model": spec, "driver": "claude", "response": f"answer {message}", "input_tokens": 1,
            "output_tokens": 1, "thinking_tokens": 0, "tool_activity_detected": False, "cost_usd": 0.0,
            "duration_seconds": 0.0,
        }

    def _grade_with_judge(self, judge: str, case: dict, response: str, cache_root: Path) -> dict:
        claim = case["rubric"][0]["claim"]
        self.graded.append(claim)
        score = 0 if judge in self.harsh or "new" in f"{claim} {case['user_message']}".split() else 1
        return {"judge": judge, "cost_usd": 0.0, "scores": {"r1": {"score": score}}}

    def run(self, *cases: dict) -> tuple[int, int, dict]:
        """One command over `cases`: (new candidate calls, new judge calls, the summary it wrote)."""
        import argparse

        self.suite_file.write_text(json.dumps({"specialist": "lab", "cases": list(cases)}), encoding="utf-8")
        self.asked.clear()
        self.graded.clear()
        args = argparse.Namespace(
            suite=str(self.suite_file), run_dir=str(self.run_dir), cases=self.only_cases,
            fixtures_root=str(self.root / "fixtures"), run_root=str(self.root / "runs"),
            only="", exclude="", group="", tag="", report_only=False,
            models=self.models, model_spec=[], arms=f"without,with={self.root / 'lens.md'}",
            judges=self.judges, reps=self.reps, claude_jobs=1, agy_jobs=1, codex_jobs=1,
            max_usd=self.max_usd, operator_approved_over_30=False, confirm_reps=self.confirm_reps,
        )
        assert (matrix.cmd_run if self.mode == "run" else matrix.cmd_fleet)(args) == 0
        summary = json.loads((self.run_dir / "summary.json").read_text(encoding="utf-8"))
        return len(self.asked), len(self.graded), summary

    def rewrite(self, name: str, change) -> None:
        path = self.run_dir / name
        rows = [change(row) for row in matrix.read_jsonl(path)]
        path.write_text("".join(json.dumps(row) + "\n" for row in rows), encoding="utf-8")


@pytest.fixture(params=["run", "fleet"])
def lab(request: pytest.FixtureRequest, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> _Lab:
    return _Lab(request.param, tmp_path, monkeypatch)


def _without_hashes(row: dict) -> dict:
    return {k: v for k, v in row.items() if k not in ("case_sha256", "rubric_sha256")}


def test_case_and_rubric_hashes_cover_the_prompt_and_every_grading_criterion():
    base = _case()
    assert matrix.case_sha256(base) == matrix.sha256_short("old prompt")
    assert matrix.case_sha256(_case(claim="new claim", pattern="x")) == matrix.case_sha256(base)
    assert matrix.rubric_sha256(_case(message="new prompt")) == matrix.rubric_sha256(base)
    assert matrix.rubric_sha256(_case(claim="new claim")) != matrix.rubric_sha256(base)
    assert matrix.rubric_sha256(_case(pattern="x")) != matrix.rubric_sha256(base)
    reordered = {**base, "rubric": [{"claim": "old claim", "id": "r1"}]}
    assert matrix.rubric_sha256(reordered) == matrix.rubric_sha256(base)


def test_an_edited_prompt_is_asked_and_graded_again_and_the_report_holds_only_it(lab: _Lab):
    asked, graded, summary = lab.run(_case())
    assert (asked, graded) == (2, 4)
    assert summary["rows"][0]["arm_means"] == {"without": 1.0, "with": 1.0}
    assert lab.run(_case())[:2] == (0, 0)  # the control: no edit, no call

    asked, graded, summary = lab.run(_case(message="a longer new prompt"))
    assert (asked, graded) == (2, 4)
    row = summary["rows"][0]
    assert row["arm_means"] == {"without": 0.5, "with": 0.5}  # d1 passes, r1 fails; 0.75 is the mean with the old rows
    assert row["arm_n"] == {"without": 1, "with": 1}
    assert row["arm_words"] == {"without": 5.0, "with": 5.0}
    assert "0.50 (n=1)" in (lab.run_dir / "SUMMARY.md").read_text(encoding="utf-8")

    # back to the first text: its answers and grades count again, with no call
    asked, graded, summary = lab.run(_case())
    assert (asked, graded) == (0, 0)
    assert summary["rows"][0]["arm_means"] == {"without": 1.0, "with": 1.0}


@pytest.mark.parametrize("edit", [{"claim": "new claim"}, {"pattern": "no such text"}], ids=["rubric", "deterministic"])
def test_an_edited_criterion_is_graded_again_on_the_saved_answer(lab: _Lab, edit: dict):
    lab.run(_case())
    asked, graded, summary = lab.run(_case(**edit))
    assert (asked, graded) == (0, 4)
    assert summary["rows"][0]["arm_means"] == {"without": 0.5, "with": 0.5}
    assert summary["rows"][0]["arm_n"] == {"without": 1, "with": 1}


def test_an_edit_of_one_case_leaves_the_saved_rows_of_the_others(lab: _Lab, capsys: pytest.CaptureFixture):
    lab.run(_case(), _case(cid="c2"))
    capsys.readouterr()
    asked, graded, summary = lab.run(_case(message="new prompt"), _case(cid="c2"))
    assert (asked, graded) == (2, 4)
    assert [row["arm_means"]["with"] for row in summary["rows"]] == [0.5, 1.0]
    if lab.mode == "run":  # the four saved answers are not all of use: c1 was edited
        assert "2 new calls (2 cached)" in capsys.readouterr().out


def test_rows_without_hashes_do_not_satisfy_a_resume_and_the_command_says_so(lab: _Lab, capsys: pytest.CaptureFixture):
    lab.run(_case())
    lab.rewrite("runs.jsonl", _without_hashes)
    lab.rewrite("grades.jsonl", lambda g: {**_without_hashes(g), "score": 0.0})
    capsys.readouterr()

    asked, graded, summary = lab.run(_case())
    assert (asked, graded) == (2, 4)
    assert summary["rows"][0]["arm_means"] == {"without": 1.0, "with": 1.0}
    assert summary["rows"][0]["arm_n"] == {"without": 1, "with": 1}
    notices = [line for line in capsys.readouterr().out.splitlines() if "without a prompt or rubric hash" in line]
    assert len(notices) == 1
    assert "2 rows of runs.jsonl" in notices[0] and "2 rows of grades.jsonl" in notices[0]


def test_a_resume_with_no_row_without_a_hash_prints_no_notice(lab: _Lab, capsys: pytest.CaptureFixture):
    lab.run(_case())
    lab.run(_case())
    assert "without a prompt or rubric hash" not in capsys.readouterr().out


def _write_report_rows(run_dir: Path, rows: list[tuple]) -> None:
    """One run and one grade for each (arm, case id, case hash, rubric hash, score[, model]); 10 words for each 0.1."""
    runs, grades = [], []
    for arm, cid, case_sha, rubric_sha, score, *model in rows:
        base = {"specialist": "lab", "arm": arm, "payload_sha256": f"sha_{arm}",
                "model_label": model[0] if model else "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": cid, "axis": "value", "targets": [], "rep": 1}
        if case_sha:
            base["case_sha256"] = case_sha
        runs.append({**base, "response_words": round(score * 100), "input_tokens": 1, "cost_usd": 0.0})
        grade = {**base, "deterministic": [], "criterion_scores": {"r1": score}, "disagreements": [], "score": score}
        grades.append({**grade, "rubric_sha256": rubric_sha} if rubric_sha else grade)
    (run_dir / "runs.jsonl").write_text("".join(json.dumps(r) + "\n" for r in runs), encoding="utf-8")
    (run_dir / "grades.jsonl").write_text("".join(json.dumps(g) + "\n" for g in grades), encoding="utf-8")


def _cells(summary: dict) -> dict[str, dict]:
    return {row["case_id"]: row["arm_means"] for row in summary["rows"]}


def test_report_without_a_suite_takes_the_latest_revision_of_each_case(tmp_path: Path):
    _write_report_rows(tmp_path, [
        ("without", "c1", None, None, 0.9), ("with", "c1", None, None, 0.9),
        ("without", "c1", "p1", "q1", 0.8), ("with", "c1", "p1", "q1", 0.8),
        ("without", "c1", "p2", "q1", 0.7), ("with", "c1", "p2", "q1", 0.7),
        ("without", "c1", "p2", "q2", 0.1), ("with", "c1", "p2", "q2", 0.3),
        ("with", "c1", None, None, 0.9),  # a row without a hash never beats one with a hash, not even as the last one
        ("without", "c2", None, None, 0.2), ("with", "c2", None, None, 0.6),
    ])
    summary = matrix.generate_report(tmp_path)
    assert _cells(summary) == {"c1": {"without": 0.1, "with": 0.3}, "c2": {"without": 0.2, "with": 0.6}}
    assert "belong to another prompt or rubric" in (tmp_path / "SUMMARY.md").read_text(encoding="utf-8")
    # the answers belong to the prompt, so both rubrics of p2 share them, and those of p1 and the old rows are out
    assert summary["rows"][0]["arm_words"] == {"without": 40.0, "with": 50.0}


def test_report_without_a_suite_never_compares_two_prompts_across_arms(tmp_path: Path):
    _write_report_rows(tmp_path, [
        ("without", "c1", "p1", "q1", 0.2), ("old", "c1", "p1", "q1", 0.5), ("with", "c1", "p1", "q1", 0.8),
        ("with", "c1", "p2", "q1", 0.9),
    ])
    summary = matrix.generate_report(tmp_path)
    assert _cells(summary) == {"c1": {"without": None, "old": None, "with": 0.9}}
    assert summary["rows"][0]["verdict"] == "N/A"


def test_report_with_a_suite_takes_its_revision_and_old_rows_only_where_no_row_has_a_hash(
    tmp_path: Path, capsys: pytest.CaptureFixture
):
    c1, c2 = _case(), _case(cid="c2")
    p, q = matrix.case_sha256(c1), matrix.rubric_sha256(c1)
    _write_report_rows(tmp_path, [
        ("without", "c1", None, None, 0.9), ("with", "c1", None, None, 0.9),
        ("without", "c1", p, q, 0.1), ("with", "c1", p, q, 0.3),
        ("without", "c1", p, "other", 0.8), ("with", "c1", "other", q, 0.8),
        ("without", "c2", None, None, 0.2), ("with", "c2", None, None, 0.6),
    ])
    summary = matrix.generate_report(tmp_path, {"specialist": "lab", "cases": [c1, c2]})
    assert _cells(summary) == {"c1": {"without": 0.1, "with": 0.3}, "c2": {"without": 0.2, "with": 0.6}}
    assert summary["rows"][0]["arm_words"]["with"] == 30.0
    out = capsys.readouterr().out
    assert "4 grades of c1 are left out" in out
    assert "2 grades of c2 have no hash" in out
    # the reader of the files is told too, not only the one who ran the command
    assert [note.split(" ", 1)[1].split(":")[0] for note in summary["notes"]] == [
        "grades of c1 are left out", "grades of c2 have no hash",
    ]
    text = (tmp_path / "SUMMARY.md").read_text(encoding="utf-8")
    assert all(note in text for note in summary["notes"])


def test_report_with_a_suite_drops_old_grades_of_a_case_with_a_new_answer_or_outside_the_suite(
    tmp_path: Path, capsys: pytest.CaptureFixture
):
    c1, c2 = _case(), _case(cid="c2")
    p, q = matrix.case_sha256(c1), matrix.rubric_sha256(c1)
    _write_report_rows(tmp_path, [
        ("without", "c1", p, q, 0.1), ("with", "c1", p, q, 0.3), ("with", "c2", None, None, 0.9),
        ("with", "gone", None, None, 0.9), ("with", "gone", "p1", "q1", 0.9), ("with", "old", None, None, 0.9),
    ])
    # c2 was asked again, and the run stopped before its grade
    with (tmp_path / "runs.jsonl").open("a", encoding="utf-8") as fh:
        fh.write(json.dumps({"arm": "with", "payload_sha256": "sha_with", "model_label": "sonnet-5.6",
                             "case_id": "c2", "case_sha256": p, "rep": 1, "response_words": 70}) + "\n")
        fh.write(json.dumps({"arm": "with", "payload_sha256": "sha_with", "model_label": "sonnet-5.6",
                             "case_id": "old", "rep": 2, "tool_activity_detected": True}) + "\n")
    summary = matrix.generate_report(tmp_path, {"specialist": "lab", "cases": [c1, c2]})
    assert _cells(summary) == {"c1": {"without": 0.1, "with": 0.3}, "c2": {"without": None, "with": None}}
    assert summary["rows"][1]["arm_words"]["with"] is None  # neither the old answer nor the one with no grade
    assert summary["tool_activity_leaks"] == 0
    out = capsys.readouterr().out
    assert "1 grades of c2 are left out" in out and "2 grades of gone are left out" in out
    assert "1 grades of old are left out: the suite has no such case" in out


def test_report_with_a_suite_that_matches_no_grade_is_refused_with_the_way_on(tmp_path: Path):
    _write_report_rows(tmp_path, [("without", "c1", "p1", "q1", 0.2), ("with", "c1", "p1", "q1", 0.8)])
    with pytest.raises(RuntimeError, match="matches the prompts and rubrics of the suite.*without --suite"):
        matrix.generate_report(tmp_path, {"specialist": "lab", "cases": [_case()]})


def test_report_without_a_suite_ignores_a_newer_revision_of_an_arm_text_that_is_not_active(tmp_path: Path):
    _write_report_rows(tmp_path, [
        ("without", "c1", "p1", "q1", 0.1), ("with", "c1", "p1", "q1", 0.3), ("with", "c1", "p2", "q1", 0.9),
    ])
    for name in ("runs.jsonl", "grades.jsonl"):
        rows = matrix.read_jsonl(tmp_path / name)
        rows[-1]["payload_sha256"] = "sha_other"
        (tmp_path / name).write_text("".join(json.dumps(row) + "\n" for row in rows), encoding="utf-8")
    summary = matrix.generate_report(tmp_path, arm_shas={"without": "sha_without", "with": "sha_with"})
    assert _cells(summary) == {"c1": {"without": 0.1, "with": 0.3}}


def test_fleet_report_leaves_out_a_suite_with_no_grade_of_its_revision_and_names_it(
    tmp_path: Path, capsys: pytest.CaptureFixture
):
    case = _case()
    suites = []
    for slug, revision in (("edited", ("p1", "q1")), ("same", (matrix.case_sha256(case), matrix.rubric_sha256(case)))):
        (tmp_path / slug).mkdir()
        _write_report_rows(tmp_path / slug, [("without", "c1", *revision, 0.2), ("with", "c1", *revision, 0.8)])
        suites.append((slug, tmp_path / slug / "suite.yaml", {"specialist": slug, "cases": [case]}))

    # a run that stopped before its first grade: after an edit of an arm text, and in a new folder
    for slug in ("new-arm", "empty"):
        (tmp_path / slug).mkdir()
        _write_report_rows(tmp_path / slug, [("with", "c1", "p1", "q1", 0.8)] if slug == "new-arm" else [])
        suites.append((slug, tmp_path / slug / "suite.yaml", {"specialist": slug, "cases": [case]}))
    (tmp_path / "new-arm" / "arms.json").write_text(json.dumps({"with": "sha_new"}), encoding="utf-8")

    fleet = matrix.generate_fleet_report(tmp_path, suites)
    assert [suite["slug"] for suite in fleet["suites"]] == ["same"]
    assert fleet["skipped"] == ["edited", "new-arm", "empty"]
    assert "**Left out, no grade of the current arms, prompts and rubrics:** `edited`, `new-arm`, `empty`" in (
        tmp_path / "FLEET_SUMMARY.md"
    ).read_text(encoding="utf-8")
    assert "edited/grades.jsonl" in capsys.readouterr().out

    with pytest.raises(RuntimeError, match="edited"):
        matrix.generate_fleet_report(tmp_path, suites[:1])


def test_a_saved_answer_with_a_unicode_line_separator_is_one_row(tmp_path: Path):
    rows = [{"response": "a\u2028b\u0085c"}, {"response": "d"}]
    path = tmp_path / "runs.jsonl"
    path.write_text("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows), encoding="utf-8")
    assert matrix.read_jsonl(path) == rows


# --- compare: an edited case is no regression ---


def _fleet_of(
    root: Path, scores: list[tuple[dict, float, float]], disagree: str = "", unhashed: tuple[str, ...] = (),
    not_run: tuple[dict, ...] = (),
) -> dict:
    """A bundle of one suite `s` made by the real fleet report: (case, score without, score with) for each case."""
    _write_suite(root / "s", scores, disagree, unhashed)
    cases = [*(case for case, _, _ in scores), *not_run]
    matrix.generate_fleet_report(root, [("s", root, {"specialist": "s", "cases": cases})])
    return matrix.load_comparison_bundle(str(root))


def _write_suite(
    folder: Path, scores: list[tuple[dict, float, float]], disagree: str = "", unhashed: tuple[str, ...] = ()
) -> None:
    rows = []
    for case, without, treated in scores:
        sha = (None, None) if case["id"] in unhashed else (matrix.case_sha256(case), matrix.rubric_sha256(case))
        rows += [("without", case["id"], *sha, without), ("with", case["id"], *sha, treated)]
    folder.mkdir(parents=True)
    _write_report_rows(folder, rows)
    grades = matrix.read_jsonl(folder / "grades.jsonl")
    for grade in grades:
        if grade["case_id"] == disagree:
            grade["disagreements"] = ["r1"]
    (folder / "grades.jsonl").write_text("".join(json.dumps(g) + "\n" for g in grades), encoding="utf-8")


@pytest.mark.parametrize("edit", [{"message": "new prompt"}, {"claim": "new claim"}, {"pattern": "x"}])
def test_compare_does_not_call_an_edited_case_a_regression_and_names_it(tmp_path: Path, edit: dict):
    same = _case(cid="c2")
    base = _fleet_of(tmp_path / "base", [(_case(), 0.2, 1.0), (same, 0.2, 0.9)])
    # the edited case falls on every count: value, FRICTION, words (100 -> 10) and judge agreement
    cand = _fleet_of(tmp_path / "cand", [(_case(**edit), 0.8, 0.1), (same, 0.2, 0.9)], disagree="c1")
    report = matrix.compare_bundles(base, cand)
    assert report["regressions"] == [] and report["passed"] is True
    suite = report["suites"][0]
    assert suite["status"] == "STABLE"
    assert suite["edited_cases"] == ["c1"]
    assert suite["axis_deltas"]["value"]["base_treat"] == suite["axis_deltas"]["value"]["cand_treat"] == 0.9
    assert suite["cand_judge_agreement"] == 1.0
    assert "**Not compared, prompt or rubric edited:** `s` (c1)" in matrix.render_comparison_markdown(report)


def test_compare_still_fails_on_a_regression_beside_an_edited_case(tmp_path: Path):
    same = _case(cid="c2")
    base = _fleet_of(tmp_path / "base", [(_case(), 0.2, 0.2), (same, 0.5, 0.9)])
    # the gain of the edited case would hide the loss of c2 in the mean
    cand = _fleet_of(tmp_path / "cand", [(_case(message="new prompt"), 0.2, 1.0), (same, 0.5, 0.6)])
    report = matrix.compare_bundles(base, cand)
    assert report["passed"] is False
    assert report["regressions"] == ["s: value treatment dropped -0.30 (0.90 -> 0.60)"]


def test_compare_calls_a_suite_with_only_edited_cases_not_compared(tmp_path: Path):
    base = _fleet_of(tmp_path / "base", [(_case(), 0.2, 1.0)])
    cand = _fleet_of(tmp_path / "cand", [(_case(message="new prompt"), 0.8, 0.1)])
    report = matrix.compare_bundles(base, cand)
    assert report["passed"] is True
    assert report["suites"][0]["status"] == "NOT_COMPARED"


def test_compare_with_a_baseline_without_hashes_compares_and_says_that_it_cannot_see_an_edit(tmp_path: Path):
    base = _fleet_of(tmp_path / "base", [(_case(), 0.2, 1.0)], unhashed=("c1",))
    cand = _fleet_of(tmp_path / "cand", [(_case(), 0.2, 0.5)])
    report = matrix.compare_bundles(base, cand)
    assert report["passed"] is False
    assert report["suites"][0]["edited_cases"] == []
    note = "**Not checked for edited prompts or rubrics, no hash or no detail saved:** `s`"
    assert note in matrix.render_comparison_markdown(report)

    checked = matrix.compare_bundles(cand, cand)
    assert "Not checked" not in matrix.render_comparison_markdown(checked)
    assert "Not compared" not in matrix.render_comparison_markdown(checked)


def test_compare_checks_the_hashed_cases_of_a_suite_that_also_holds_unhashed_ones(tmp_path: Path):
    old = _case(cid="c2")
    base = _fleet_of(tmp_path / "base", [(_case(), 0.2, 1.0), (old, 0.5, 0.9)], unhashed=("c2",))
    cand = _fleet_of(tmp_path / "cand", [(_case(message="new prompt"), 0.8, 0.1), (old, 0.5, 0.6)])
    report = matrix.compare_bundles(base, cand)
    assert report["regressions"] == ["s: value treatment dropped -0.30 (0.90 -> 0.60)"]
    assert report["suites"][0]["edited_cases"] == ["c1"]
    assert report["suites"][0]["edits_checked"] is False


def test_compare_judges_by_the_cases_that_ran(tmp_path: Path):
    other = _case(cid="c2")
    base = _fleet_of(tmp_path / "base", [(_case(), 0.2, 1.0), (other, 0.2, 1.0)])
    edited = _fleet_of(tmp_path / "edited", [(_case(message="new prompt"), 0.8, 0.1)], not_run=(other,))
    suite = matrix.compare_bundles(base, edited)["suites"][0]
    assert suite["status"] == "NOT_COMPARED"
    assert suite["edits_checked"] is True  # c2 has no hash because it did not run

    same = _fleet_of(tmp_path / "same", [(_case(), 0.2, 1.0)], not_run=(other,))
    suite = matrix.compare_bundles(base, same)["suites"][0]
    assert (suite["status"], suite["edited_cases"], suite["edits_checked"]) == ("STABLE", [], True)


def _tagged_fleet(root: Path, tag: str, suites: dict[str, list[tuple[dict, float, float]]]) -> None:
    for slug, scores in suites.items():
        _write_suite(root / f"{slug}-{tag}", scores)
    matrix.generate_fleet_report(
        root,
        [(slug, root, {"specialist": slug, "cases": [c for c, _, _ in scores]}) for slug, scores in suites.items()],
        tag=tag,
    )


def _compare(base: Path, cand: Path) -> dict:
    return matrix.compare_bundles(matrix.load_comparison_bundle(str(base)), matrix.load_comparison_bundle(str(cand)))


def test_compare_reads_the_folder_of_the_suite_and_not_one_with_the_same_prefix(tmp_path: Path):
    a, b = _case(cid="a1"), _case(cid="b1")
    _tagged_fleet(tmp_path / "base", "20261229", {"x": [(a, 0.2, 0.9)], "x-more": [(b, 0.2, 0.9)]})
    _tagged_fleet(tmp_path / "cand", "20261230", {
        "x": [(a, 0.2, 0.2)], "x-more": [(_case(message="new prompt", cid="b1"), 0.2, 0.1)],
    })
    report = _compare(tmp_path / "base", tmp_path / "cand")
    assert [(s["slug"], s["status"], s["edited_cases"]) for s in report["suites"]] == [
        ("x", "REGRESSION", []), ("x-more", "NOT_COMPARED", ["b1"]),
    ]
    assert report["passed"] is False


def test_compare_reads_the_tag_that_the_fleet_summary_reports(tmp_path: Path):
    c1, c2 = _case(), _case(cid="c2")
    _tagged_fleet(tmp_path / "base", "20261228", {"x": [(c1, 0.2, 0.9), (c2, 0.2, 0.9)]})
    _write_suite(tmp_path / "cand" / "x-20261230", [(_case(message="new prompt"), 0.2, 0.9), (c2, 0.2, 0.9)])
    matrix.generate_report(tmp_path / "cand" / "x-20261230")
    _tagged_fleet(tmp_path / "cand", "20261229", {"x": [(c1, 0.2, 0.9), (c2, 0.2, 0.1)]})
    assert _compare(tmp_path / "base", tmp_path / "cand")["passed"] is False

    # a fleet summary that names no folder: the figures find the folder, not the last tag
    path = tmp_path / "cand" / "fleet_summary.json"
    fleet = json.loads(path.read_text(encoding="utf-8"))
    del fleet["suites"][0]["run_dir"]
    path.write_text(json.dumps(fleet), encoding="utf-8")
    report = _compare(tmp_path / "base", tmp_path / "cand")
    assert report["passed"] is False
    assert report["suites"][0]["edited_cases"] == [] and report["suites"][0]["edits_checked"] is True


def test_compare_finds_the_detail_of_a_tagged_folder_that_was_renamed_to_its_slug(tmp_path: Path):
    c1, c2, c3 = _case(), _case(cid="c2"), _case(cid="c3")
    _tagged_fleet(tmp_path / "base", "20261228", {"x": [(c1, 0.2, 0.9), (c2, 0.9, 0.5), (c3, 0.9, 0.9)]})
    (tmp_path / "base" / "x-20261228").rename(tmp_path / "base" / "x")
    # c1 is edited, and the FRICTION moves from c2 to c3: the count and the means stay the same
    _tagged_fleet(tmp_path / "cand", "20261229", {
        "x": [(_case(message="new prompt"), 0.2, 0.1), (c2, 0.9, 0.9), (c3, 0.9, 0.5)],
    })
    report = _compare(tmp_path / "base", tmp_path / "cand")
    assert report["regressions"] == ["x: cell c3/sonnet-5.6: REDUNDANT -> FRICTION"]
    assert report["suites"][0]["edited_cases"] == ["c1"]


def test_compare_takes_no_figure_from_a_folder_reported_again_after_the_fleet(tmp_path: Path):
    c2 = _case(cid="c2")
    _tagged_fleet(tmp_path / "base", "20261228", {"x": [(_case(), 0.2, 0.9), (c2, 0.2, 0.9)]})
    _tagged_fleet(tmp_path / "cand", "20261229", {"x": [(_case(message="new prompt"), 0.2, 0.9), (c2, 0.2, 0.1)]})
    folder = tmp_path / "cand" / "x-20261229"
    for name in ("runs.jsonl", "grades.jsonl"):
        rows = matrix.read_jsonl(folder / name)
        rows += [{**row, "arm": "old", "payload_sha256": "sha_old", "score": 0.9, "response_words": 90}
                 for row in rows if row["arm"] == "with"]
        (folder / name).write_text("".join(json.dumps(row) + "\n" for row in rows), encoding="utf-8")
    matrix.generate_report(folder, arm_shas={"without": "sha_without", "old": "sha_old"})

    report = _compare(tmp_path / "base", tmp_path / "cand")
    assert report["passed"] is False
    assert any("value treatment dropped" in reason for reason in report["regressions"])
    assert report["suites"][0]["edits_checked"] is False


def test_compare_still_reads_the_cell_verdicts_of_a_detail_that_it_cannot_confirm(tmp_path: Path):
    c1, c2 = _case(), _case(cid="c2")
    _tagged_fleet(tmp_path / "base", "20261228", {"x": [(c1, 0.9, 0.5), (c2, 0.9, 0.9)]})
    _tagged_fleet(tmp_path / "cand", "20261229", {"x": [(c1, 0.9, 0.9), (c2, 0.9, 0.5)]})
    path = tmp_path / "base" / "fleet_summary.json"
    fleet = json.loads(path.read_text(encoding="utf-8"))
    fleet["suites"][0]["word_means"]["without"] += 1
    path.write_text(json.dumps(fleet), encoding="utf-8")
    report = _compare(tmp_path / "base", tmp_path / "cand")
    assert report["regressions"] == ["x: cell c2/sonnet-5.6: REDUNDANT -> FRICTION"]
    assert report["suites"][0]["edits_checked"] is False


def test_report_without_a_suite_shows_the_prompt_of_the_last_run_after_a_revert(lab: _Lab):
    lab.run(_case())
    lab.run(_case(message="new prompt"))
    asked, graded, _ = lab.run(_case())
    assert (asked, graded) == (0, 0)  # every row is cached, so the last graded row is of "new prompt"
    row = matrix.generate_report(lab.run_dir)["rows"][0]
    assert row["case_sha256"] == matrix.case_sha256(_case())
    assert row["arm_means"] == {"without": 1.0, "with": 1.0}


def test_report_without_a_suite_reads_older_rows_when_the_last_run_graded_nothing_and_says_so(lab: _Lab):
    lab.run(_case())
    active = json.loads((lab.run_dir / "active.json").read_text(encoding="utf-8"))
    active["cases"]["c1"] = ["sha_x", "sha_y"]
    (lab.run_dir / "active.json").write_text(json.dumps(active), encoding="utf-8")
    summary = matrix.generate_report(lab.run_dir)
    assert summary["rows"][0]["case_sha256"] == matrix.case_sha256(_case())
    assert summary["notes"] == ["2 grades of c1 are of an older prompt or rubric: the last run graded none of its own"]


def test_report_counts_the_grades_of_one_judge_panel_and_names_the_others(lab: _Lab):
    lab.run(_case())
    lab.judges, lab.harsh = "neon,hydrogen", {"neon", "hydrogen"}
    asked, graded, summary = lab.run(_case())
    assert (asked, graded) == (0, 4)
    row = summary["rows"][0]
    assert row["arm_n"] == {"without": 1, "with": 1}
    assert row["arm_means"] == {"without": 0.5, "with": 0.5}
    assert summary["notes"] == ["2 grades of c1 are left out: another judge panel gave them"]

    # back to the first panel: every grade is cached, and the report shows that panel again
    lab.judges, lab.harsh = "sonnet-5.6,hydrogen", set()
    assert lab.run(_case())[2]["rows"][0]["arm_means"] == {"without": 1.0, "with": 1.0}
    assert matrix.generate_report(lab.run_dir)["rows"][0]["arm_means"] == {"without": 1.0, "with": 1.0}


def test_report_keeps_a_case_that_only_an_older_judge_panel_graded(lab: _Lab):
    lab.run(_case(), _case(cid="c2"))
    lab.rewrite("grades.jsonl", lambda g: {**g, "judges_sig": "older"} if g["case_id"] == "c2" else g)
    summary = matrix.generate_report(lab.run_dir)
    assert [row["arm_n"] for row in summary["rows"]] == [{"without": 1, "with": 1}] * 2
    assert summary["notes"] == ["2 grades of c2 are by other judges than those of the last run"]


def test_report_keeps_the_older_judge_panel_when_the_new_one_graded_one_arm_only(lab: _Lab):
    lab.run(_case())
    lab.judges, lab.harsh = "neon,hydrogen", {"neon", "hydrogen"}
    lab.run(_case())
    path = lab.run_dir / "grades.jsonl"  # the second run stopped before it graded the `with` answer
    rows = [g for g in matrix.read_jsonl(path) if not ("neon" in g["judges_sig"] and g["arm"] == "with")]
    path.write_text("".join(json.dumps(g) + "\n" for g in rows), encoding="utf-8")
    summary = matrix.generate_report(lab.run_dir)
    assert summary["rows"][0]["arm_means"] == {"without": 1.0, "with": 1.0}
    assert summary["notes"] == [
        "1 grades of c1 are left out: another judge panel gave them",
        "2 grades of c1 are by other judges than those of the last run",
    ]


def test_report_keeps_the_older_judge_panel_when_the_new_one_graded_the_first_rep_only(lab: _Lab):
    lab.reps = 3
    lab.run(_case())
    lab.judges, lab.harsh = "neon,hydrogen", {"neon", "hydrogen"}
    assert lab.run(_case())[2]["rows"][0]["arm_means"] == {"without": 0.5, "with": 0.5}
    path = lab.run_dir / "grades.jsonl"  # the second run stopped after its first rep of both arms
    rows = [g for g in matrix.read_jsonl(path) if not ("neon" in g["judges_sig"] and g["rep"] > 1)]
    path.write_text("".join(json.dumps(g) + "\n" for g in rows), encoding="utf-8")
    row = matrix.generate_report(lab.run_dir)["rows"][0]
    assert (row["arm_means"], row["arm_n"]) == ({"without": 1.0, "with": 1.0}, {"without": 3, "with": 3})


def test_report_takes_the_judge_panel_with_both_arms_before_the_one_with_more_reps(lab: _Lab):
    lab.reps = 3
    lab.run(_case())
    lab.judges, lab.harsh = "neon,hydrogen", {"neon", "hydrogen"}
    lab.run(_case())
    path = lab.run_dir / "grades.jsonl"  # the older panel has 3 grades of one arm, the new one 1 of each
    rows = [g for g in matrix.read_jsonl(path) if (g["rep"] == 1 if "neon" in g["judges_sig"] else g["arm"] == "with")]
    path.write_text("".join(json.dumps(g) + "\n" for g in rows), encoding="utf-8")
    assert matrix.generate_report(lab.run_dir)["rows"][0]["arm_means"] == {"without": 0.5, "with": 0.5}


def test_report_takes_the_new_judge_panel_for_the_models_that_the_last_run_graded(lab: _Lab):
    lab.models = "sonnet-5.6,opus-5.6"
    lab.run(_case())
    lab.models, lab.judges, lab.harsh = "sonnet-5.6", "neon,hydrogen", {"neon", "hydrogen"}
    rows = lab.run(_case())[2]["rows"]
    assert {row["model"]: row["arm_means"]["with"] for row in rows} == {"sonnet-5.6": 0.5, "opus-5.6": 1.0}


def test_report_without_a_suite_leaves_out_a_case_that_the_last_run_did_not_have(lab: _Lab):
    lab.run(_case(), _case(cid="c2"))
    lab.run(_case())
    summary = matrix.generate_report(lab.run_dir)
    assert [row["case_id"] for row in summary["rows"]] == ["c1"]
    assert summary["notes"] == ["2 grades of c2 are left out: the suite has no such case"]


def test_report_counts_the_words_of_graded_answers_only(tmp_path: Path):
    rows = [("without", "c1", "a", "b", 0.5), ("with", "c1", "a", "b", 0.9)]
    _write_report_rows(tmp_path, rows)
    grades = matrix.read_jsonl(tmp_path / "grades.jsonl")
    (tmp_path / "grades.jsonl").write_text(json.dumps(grades[0]) + "\n", encoding="utf-8")
    (tmp_path / "arms.json").write_text(json.dumps({"without": "sha_without", "with": "sha_with"}), encoding="utf-8")
    graded = json.dumps({**grades[1], "case_id": "c2"}) + "\n"
    with (tmp_path / "grades.jsonl").open("a", encoding="utf-8") as fh:
        fh.write(graded)
    words = {row["case_id"]: row["arm_words"] for row in matrix.generate_report(tmp_path)["rows"]}
    assert words["c1"] == {"without": 50.0, "with": None}


def test_a_run_that_selects_no_case_leaves_the_record_of_the_last_run(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    lab = _Lab("run", tmp_path, monkeypatch)
    lab.run(_case())
    before = [(lab.run_dir / name).read_text(encoding="utf-8") for name in ("active.json", "arms.json")]
    lab.only_cases, lab.judges = "typo", "neon"
    with pytest.raises(SystemExit, match="No matching cases"):
        lab.run(_case(message="new prompt"))
    assert [(lab.run_dir / name).read_text(encoding="utf-8") for name in ("active.json", "arms.json")] == before


def test_report_without_a_record_of_the_judges_takes_the_last_panel_of_each_case(lab: _Lab):
    lab.run(_case())
    lab.judges, lab.harsh = "neon,hydrogen", {"neon", "hydrogen"}
    lab.run(_case())
    (lab.run_dir / "active.json").unlink(missing_ok=True)
    assert matrix.generate_report(lab.run_dir)["rows"][0]["arm_means"] == {"without": 0.5, "with": 0.5}


def test_compare_counts_no_case_that_only_one_side_ran_and_names_it(tmp_path: Path):
    c1, c2, c3 = _case(), _case(cid="c2"), _case(cid="c3")
    base = _fleet_of(tmp_path / "base", [(c1, 0.2, 0.9), (c2, 0.2, 1.0)])
    cand = _fleet_of(tmp_path / "cand", [(c1, 0.2, 0.9), (c3, 0.9, 0.1)], not_run=(c2,))
    report = matrix.compare_bundles(base, cand)
    assert report["regressions"] == []
    assert report["suites"][0]["status"] == "STABLE"
    assert report["suites"][0]["unmatched_cases"] == ["c2", "c3"]
    assert "**Not compared, no grade for both arms on both sides:** `s` (c2, c3)" in matrix.render_comparison_markdown(report)


def test_compare_sees_a_regression_that_a_new_easy_case_would_hide(tmp_path: Path):
    base = _fleet_of(tmp_path / "base", [(_case(), 0.2, 0.9)])
    cand = _fleet_of(tmp_path / "cand", [(_case(), 0.2, 0.75), (_case(cid="c2"), 0.2, 1.0)])
    report = matrix.compare_bundles(base, cand)
    assert report["regressions"] == ["s: value treatment dropped -0.15 (0.90 -> 0.75)"]


def test_compare_of_two_suites_with_no_common_case_is_not_compared(tmp_path: Path):
    base = _fleet_of(tmp_path / "base", [(_case(), 0.2, 0.9)])
    cand = _fleet_of(tmp_path / "cand", [(_case(cid="c2"), 0.9, 0.1)], disagree="c2")
    report = matrix.compare_bundles(base, cand)
    assert (report["passed"], report["suites"][0]["status"]) == (True, "NOT_COMPARED")
    assert "**Compared suites:** 0 of 1 in both bundles" in matrix.render_comparison_markdown(report)


def test_compare_leaves_a_one_sided_case_out_of_a_baseline_without_judge_counts(tmp_path: Path):
    """The frozen baselines: rows with no hash, no `judged` and no `disagreed`."""
    base = _fleet_of(tmp_path / "base", [(_case(), 0.2, 0.7), (_case(cid="c2"), 0.2, 1.0)], unhashed=("c1", "c2"))
    for row in base["s"]["detail"]["rows"]:
        del row["judged"], row["disagreed"]
    base["s"]["detail"]["judge_agreement"] = 0.91
    cand = _fleet_of(tmp_path / "cand", [(_case(), 0.2, 0.7)])
    suite = matrix.compare_bundles(base, cand)["suites"][0]
    assert suite["status"] == "STABLE"
    assert suite["unmatched_cases"] == ["c2"]
    assert suite["base_judge_agreement"] == 0.91
    assert suite["edits_checked"] is False


def _cell_fleet(root: Path, cells: dict[tuple[str, str], tuple[float | None, float | None]]) -> dict:
    """Like `_fleet_of`, with (score without, score with) for each (case id, model); None is no grade."""
    (root / "s").mkdir(parents=True)
    cases = {cid: _case(cid=cid) for cid, _ in cells}
    _write_report_rows(root / "s", [
        (arm, cid, matrix.case_sha256(cases[cid]), matrix.rubric_sha256(cases[cid]), score, model)
        for (cid, model), scores in cells.items()
        for arm, score in zip(("without", "with"), scores)
        if score is not None
    ])
    matrix.generate_fleet_report(root, [("s", root, {"specialist": "s", "cases": list(cases.values())})])
    return matrix.load_comparison_bundle(str(root))


@pytest.mark.parametrize("part", [(0.5, None), (None, 0.5)])
def test_compare_leaves_out_and_names_a_case_with_a_grade_for_one_arm_only(tmp_path: Path, part: tuple):
    base = _cell_fleet(tmp_path / "base", {("c1", "m1"): (0.5, 0.5), ("c2", "m1"): (0.5, 1.0)})
    cand = _cell_fleet(tmp_path / "cand", {("c1", "m1"): part, ("c2", "m1"): (0.5, 0.7)})
    report = matrix.compare_bundles(base, cand)
    assert report["regressions"] == ["s: value treatment dropped -0.30 (1.00 -> 0.70)"]
    assert report["suites"][0]["unmatched_cases"] == ["c1"]


def test_compare_leaves_out_and_names_the_one_model_that_lacks_a_case(tmp_path: Path):
    full = {("c1", "m1"): (0.5, 0.9), ("c1", "m2"): (0.5, 0.5), ("c2", "m1"): (0.5, 0.9), ("c2", "m2"): (0.5, 0.9)}
    base = _cell_fleet(tmp_path / "base", full)
    cand = _cell_fleet(tmp_path / "cand", {
        ("c1", "m1"): (0.5, 0.75), ("c2", "m1"): (0.5, 0.75), ("c2", "m2"): (0.5, 0.75),
    })
    report = matrix.compare_bundles(base, cand)
    assert report["regressions"] == ["s: value treatment dropped -0.15 (0.90 -> 0.75)"]
    assert report["suites"][0]["unmatched_cases"] == ["c1/m2"]
    back = matrix.compare_bundles(cand, base)["suites"][0]
    assert back["axis_deltas"]["value"]["delta_treat"] == 0.15
    assert back["unmatched_cases"] == ["c1/m2"]


def test_compare_still_compares_a_new_model_with_the_old_ones(tmp_path: Path):
    base = _cell_fleet(tmp_path / "base", {("c1", "m1"): (0.5, 0.9), ("c2", "m1"): (0.5, 0.9)})
    cand = _cell_fleet(tmp_path / "cand", {(cid, "m9"): (0.5, 0.7) for cid in ("c1", "c2")} | {("c3", "m9"): (0.5, 1.0)})
    report = matrix.compare_bundles(base, cand)
    assert report["regressions"] == ["s: value treatment dropped -0.20 (0.90 -> 0.70)"]
    assert report["suites"][0]["unmatched_cases"] == ["c3"]


def test_compare_needs_no_grade_of_a_bare_arm_that_the_suite_does_not_have(tmp_path: Path):
    for side, score in (("base", 0.9), ("cand", 0.7)):
        (tmp_path / side).mkdir()
        _write_report_rows(tmp_path / side, [("old", "c1", "a", "b", 0.9), ("new", "c1", "a", "b", score)])
        matrix.generate_report(tmp_path / side)
    report = _compare(tmp_path / "base", tmp_path / "cand")
    assert report["regressions"] == ["lab: value treatment dropped -0.20 (0.90 -> 0.70)"]


def _drop_grades(lab: _Lab, drop) -> None:
    path = lab.run_dir / "grades.jsonl"
    rows = [g for g in matrix.read_jsonl(path) if not drop(g)]
    path.write_text("".join(json.dumps(g) + "\n" for g in rows), encoding="utf-8")


def test_report_and_compare_name_a_row_with_fewer_reps_than_the_run_asked_for(lab: _Lab, tmp_path: Path):
    lab.reps = 3
    lab.run(_case(), _case(cid="c2"))
    full = tmp_path / "full"
    full.mkdir()
    (full / "summary.json").write_text((lab.run_dir / "summary.json").read_text(encoding="utf-8"), encoding="utf-8")
    _drop_grades(lab, lambda g: g["case_id"] == "c1" and g["arm"] == "with" and g["rep"] > 1)
    summary = matrix.generate_report(lab.run_dir)
    assert summary["notes"] == ["c1/sonnet-5.6 has fewer than the 3 reps that its run asked for"]

    for base, cand in ((full, lab.run_dir), (lab.run_dir, full)):
        report = _compare(base, cand)
        assert report["passed"] is True
        assert report["suites"][0]["short_rows"] == ["c1/sonnet-5.6"]
        assert "**Compared with fewer reps than asked for:** `lab` (c1/sonnet-5.6)" in (
            matrix.render_comparison_markdown(report)
        )
    assert _compare(full, full)["suites"][0]["short_rows"] == []


def test_report_names_no_short_row_when_the_last_run_asked_for_fewer_reps_or_left_no_record(lab: _Lab):
    lab.reps = 3
    lab.run(_case())
    lab.reps = 1
    assert lab.run(_case())[2]["notes"] == []
    path = lab.run_dir / "active.json"
    active = {k: v for k, v in json.loads(path.read_text(encoding="utf-8")).items() if k != "reps"}
    path.write_text(json.dumps(active), encoding="utf-8")
    assert matrix.generate_report(lab.run_dir)["notes"] == []
    assert matrix._load_active(lab.run_dir)[0] == "hydrogen,sonnet-5.6"  # the rest of an older record still counts


def test_report_names_no_short_row_of_a_model_that_a_later_run_did_not_ask(lab: _Lab):
    lab.models = "sonnet-5.6,opus-5.6"
    lab.run(_case())
    lab.models, lab.reps = "sonnet-5.6", 3
    assert lab.run(_case())[2]["notes"] == []


def test_report_judges_the_reps_of_a_case_by_the_last_run_that_asked_for_it(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    lab = _Lab("run", tmp_path, monkeypatch)
    cases = [_case(), _case(cid="c2")]
    lab.run(*cases)
    lab.only_cases, lab.reps = "c1", 3
    assert lab.run(*cases)[2]["notes"] == []  # c2 has the 1 rep that its own run asked for

    _drop_grades(lab, lambda g: g["rep"] > 1)  # the run stopped after its first rep of c1
    lab.only_cases, lab.reps = "c2", 1
    assert lab.run(*cases)[2]["notes"] == ["c1/sonnet-5.6 has fewer than the 3 reps that its run asked for"]


@pytest.mark.parametrize("reps", [None, "x", 3, [], {"c1/sonnet-5.6": "3"}, {"c1/sonnet-5.6": None}])
def test_a_wrong_reps_value_loses_nothing_else_of_the_record(tmp_path: Path, reps: object):
    record = {"judges_sig": "a", "cases": {"c1": ["p", "q"]}, "reps": reps}
    (tmp_path / "active.json").write_text(json.dumps(record), encoding="utf-8")
    assert matrix._load_active(tmp_path) == ("a", {"c1": ("p", "q")}, {})


def test_report_names_no_short_row_for_a_case_that_did_not_run(lab: _Lab):
    cases = [_case(), _case(cid="c2")]
    lab.run(*cases)
    _drop_grades(lab, lambda g: g["case_id"] == "c2")
    assert matrix.generate_report(lab.run_dir, {"specialist": "lab", "cases": cases})["notes"] == []


def test_compare_names_no_short_row_that_it_leaves_out(tmp_path: Path):
    base = _cell_fleet(tmp_path / "base", {("c1", "m1"): (0.5, 0.9)})
    cand = _cell_fleet(tmp_path / "cand", {("c1", "m1"): (0.5, 0.9), ("c2", "m1"): (0.5, 0.9)})
    for row in cand["s"]["detail"]["rows"]:
        row["reps"] = 3
    suite = matrix.compare_bundles(base, cand)["suites"][0]
    assert (suite["short_rows"], suite["unmatched_cases"]) == (["c1/m1"], ["c2"])


# --- Money, old text against new text, blunt friction cases, confirmed friction ---


def test_a_call_through_agy_or_codex_costs_its_list_price():
    # 1M uncached input, 1M cached input and 1M output of each
    m = 1_000_000
    assert matrix.list_price_usd("gemini-4-neon-xhigh", m, m, m) == pytest.approx(3.0 + 0.15 + 15.0)
    assert matrix.list_price_usd("gemini-4-hydrogen-high", m, m, m) == pytest.approx(1.5 + 0.075 + 7.5)
    assert matrix.list_price_usd("gpt-6.2-sol@high", m, m, m) == pytest.approx(2.0 + 0.10 + 10.0)
    # a model without a known price takes the dearest rates, so that the cap still holds
    assert matrix.list_price_usd("gemini-9-new-high", m, m, m) == pytest.approx(4.0 + 0.25 + 20.0)


def test_the_agy_and_codex_drivers_report_what_a_call_costs(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    from types import SimpleNamespace

    agy = {"status": "SUCCESS", "response": "ok", "usage": {"input_tokens": 1000, "cache_read_tokens": 2000, "output_tokens": 300}}
    codex = [
        {"type": "item.completed", "item": {"type": "agent_message", "text": "ok"}},
        # codex counts the cached tokens inside input_tokens
        {"type": "turn.completed", "usage": {"input_tokens": 3000, "cached_input_tokens": 2000, "output_tokens": 300}},
    ]

    def fake_run(cmd, **_):
        out = "\n".join(map(json.dumps, codex)) if cmd[0] == "codex" else json.dumps(agy)
        return SimpleNamespace(returncode=0, stdout=out, stderr="")

    monkeypatch.setattr(matrix.subprocess, "run", fake_run)
    got = matrix.call_agy_cli("gemini-4-neon-high", "", "hi", tmp_path)
    assert got["cost_usd"] == pytest.approx((1000 * 3.0 + 2000 * 0.15 + 300 * 15.0) / 1e6)
    got = matrix.call_codex_cli("gpt-6.2-sol@high", "", "hi", tmp_path)
    assert got["cost_usd"] == pytest.approx((1000 * 2.0 + 2000 * 0.10 + 300 * 10.0) / 1e6)


def _pair_rows(arms: dict[str, list[float]], cid: str = "c1") -> list[tuple]:
    """One row for each arm and model: the scores of an arm, model by model."""
    models = ["sonnet-5.6", "opus-5.6", "hydrogen", "neon"]
    return [(arm, cid, "p", "q", x, m) for arm, scores in arms.items() for m, x in zip(models, scores)]


def test_report_says_when_the_new_text_is_worse_than_the_old_one(tmp_path: Path):
    _write_report_rows(tmp_path, [
        # c1: no cell falls by 0.20 against `without`, and the case still loses 0.15 against `old`
        *_pair_rows({"without": [0.2] * 4, "old": [1.0] * 4, "with": [0.8, 0.8, 0.9, 0.9]}),
        *_pair_rows({"without": [0.2] * 4, "old": [0.9] * 4, "with": [0.9, 0.8, 0.9, 0.9]}, "c2"),
        *_pair_rows({"without": [0.2] * 4, "old": [0.5] * 4, "with": [0.9] * 4}, "c3"),
    ])
    summary = matrix.generate_report(tmp_path)
    assert {r["verdict"] for r in summary["rows"]} == {"EARNS_KEEP"}
    assert [(p["case_id"], p["base"], p["treat"], p["delta"], p["verdict"]) for p in summary["arm_pairs"]] == [
        ("c1", "old", "with", -0.15, "REGRESSED"),
        ("c2", "old", "with", -0.025, "SAME"),
        ("c3", "old", "with", 0.4, "IMPROVED"),
    ]
    text = (tmp_path / "SUMMARY.md").read_text(encoding="utf-8")
    assert "| `c1` | `old` | `with` | 1.00 | 0.85 | -0.15 | **REGRESSED** |" in text


def test_report_pairs_the_claude_md_arm_with_the_arm_that_adds_the_text_to_it(tmp_path: Path):
    _write_report_rows(tmp_path, _pair_rows(
        {"without": [0.1] * 4, "claude_md": [0.5] * 4, "with_claude_md": [0.9] * 4, "with": [0.8] * 4}
    ))
    pairs = matrix.generate_report(tmp_path)["arm_pairs"]
    assert [(p["base"], p["treat"], p["delta"]) for p in pairs] == [("claude_md", "with_claude_md", 0.4)]


def test_report_names_a_friction_case_that_the_bare_model_fails(tmp_path: Path):
    blunt, sharp = {**_case(cid="blunt"), "axis": "friction"}, {**_case(cid="sharp"), "axis": "friction"}
    rows = [
        (arm, c["id"], matrix.case_sha256(c), matrix.rubric_sha256(c), score, m)
        for c, bare in ((blunt, 0.5), (sharp, 0.9)) for m in ("sonnet-5.6", "neon")
        for arm, score in (("without", bare), ("with", 1.0))
    ]
    _write_report_rows(tmp_path, rows)
    notes = matrix.generate_report(tmp_path, {"specialist": "lab", "cases": [blunt, sharp]})["notes"]
    assert [n for n in notes if "friction case" in n] == [
        "friction case blunt cannot show harm: the bare model scores 0.50 on it, below 0.85"
    ]


@pytest.mark.parametrize("bad_answers,verdict", [(6, "FRICTION"), (1, "REDUNDANT")])
def test_a_friction_verdict_is_asked_again_before_it_counts(lab: _Lab, monkeypatch, bad_answers: int, verdict: str):
    """Three reps of the same text give a false FRICTION in 1 of 100 cells, so those cells get more reps."""
    lab.reps, lab.confirm_reps, lab.models = 3, 6, "sonnet-5.6,opus-5.6"
    asked: list[tuple[str, bool]] = []

    def call(spec: str, preamble: str, message: str, cache_root: Path, **_: object) -> dict:
        treated = "Lens text." in preamble
        asked.append((spec, treated))
        bad = treated and spec == "opus-5.6" and asked.count((spec, True)) <= bad_answers
        return {**_Lab._call_model(lab, spec, preamble, message, cache_root), "response": "bad" if bad else "good"}

    monkeypatch.setattr(matrix, "call_model", call)
    monkeypatch.setattr(matrix, "grade_with_judge", lambda judge, case, response, cache_root: {
        "judge": judge, "cost_usd": 0.0, "scores": {"r1": {"score": int(response == "good")}}})
    case = {k: v for k, v in _case().items() if k != "deterministic"}

    *_, summary = lab.run(case)
    rows = {r["model"]: r for r in summary["rows"]}
    assert (rows["opus-5.6"]["verdict"], rows["opus-5.6"]["arm_n"]) == (verdict, {"without": 6, "with": 6})
    assert rows["sonnet-5.6"]["arm_n"] == {"without": 3, "with": 3}, "a cell without friction is not asked again"
    assert not summary["notes"]
    if lab.mode == "fleet":
        fleet = json.loads((lab.run_dir.parent / "fleet_summary.json").read_text(encoding="utf-8"))
        counts = {"REDUNDANT": 1, "FRICTION": 1} if verdict == "FRICTION" else {"REDUNDANT": 2}
        assert fleet["suites"][0]["verdict_counts"] == counts

    assert lab.run(case)[0] == 0, "the same command again asks nothing"


def _arm_scores(lab: _Lab, monkeypatch: pytest.MonkeyPatch, score, usd: float = 0.0, judge_usd: float = 0.0) -> list[tuple[str, bool]]:
    """Fakes whose answer scores `score(model, treated, nth answer of that model and arm)`; returns the calls."""
    asked: list[tuple[str, bool]] = []

    def call(spec: str, preamble: str, message: str, cache_root: Path, **_: object) -> dict:
        key = (spec, "Lens text." in preamble)
        asked.append(key)
        return {**_Lab._call_model(lab, spec, preamble, message, cache_root), "cost_usd": usd,
                "response": "good" if score(*key, asked.count(key)) else "bad"}

    monkeypatch.setattr(matrix, "call_model", call)
    monkeypatch.setattr(matrix, "grade_with_judge", lambda judge, case, response, cache_root: {
        "judge": judge, "cost_usd": judge_usd, "scores": {"r1": {"score": int(response == "good")}}})
    return asked


def _plain_case() -> dict:
    return {k: v for k, v in _case().items() if k != "deterministic"}


def test_a_confirm_step_that_stopped_goes_on_and_grades_every_rep(lab: _Lab, monkeypatch: pytest.MonkeyPatch):
    # `with` is bad on reps 1, 5 and 6, `without` on rep 4: FRICTION after 3 reps and after 6, and not with
    # the first four grades of `with`
    def good(row: dict) -> bool:
        return row["rep"] not in ((1, 5, 6) if row["arm"] == "with" else (4,))

    lab.reps, lab.confirm_reps = 3, 6
    _arm_scores(lab, monkeypatch, lambda model, treated, nth: not treated)
    lab.run(_plain_case())
    lab.rewrite("runs.jsonl", lambda r: {**r, "response": "good" if good(r) else "bad"})
    lab.rewrite("grades.jsonl", lambda g: {**g, "score": float(good(g))})
    path = lab.run_dir / "grades.jsonl"
    rows = [r for r in matrix.read_jsonl(path) if r["arm"] == "without" or r["rep"] <= 4]
    path.write_text("".join(json.dumps(r) + "\n" for r in rows), encoding="utf-8")
    new_calls, _, again = lab.run(_plain_case())
    assert new_calls == 0
    assert (again["rows"][0]["arm_n"], again["rows"][0]["verdict"]) == ({"without": 6, "with": 6}, "FRICTION")


def test_a_folder_with_more_reps_than_asked_is_no_stopped_confirm_step(lab: _Lab, monkeypatch: pytest.MonkeyPatch):
    lab.reps, lab.confirm_reps = 3, 6
    asked = _arm_scores(lab, monkeypatch, lambda *_: True)
    lab.run(_plain_case())
    lab.reps = 1
    lab.run(_plain_case())
    assert len(asked) == 6, "three answers for each arm, and no more"


@pytest.mark.parametrize("change", ["prompt", "rubric", "text", "judges"])
def test_friction_of_an_older_prompt_rubric_text_or_panel_asks_nothing_again(lab: _Lab, monkeypatch, change: str):
    lab.reps, lab.confirm_reps = 3, 6
    ok = {"now": False}
    _arm_scores(lab, monkeypatch, lambda model, treated, nth: ok["now"] or not treated)
    lab.run(_plain_case())
    ok["now"] = True
    case = _plain_case()
    if change == "prompt":
        case["user_message"] += " Again."
    elif change == "rubric":
        case["rubric"] = [{**case["rubric"][0], "claim": "Another claim."}]
    elif change == "judges":
        lab.judges = "sonnet-5.6"
    else:
        (lab.root / "lens.md").write_text("Lens text. More.\n", encoding="utf-8")
    lab.rewrite("runs.jsonl", lambda r: {**r, "response": "good"})
    before = len(matrix.read_jsonl(lab.run_dir / "grades.jsonl"))
    *_, summary = lab.run(case)
    bought = matrix.read_jsonl(lab.run_dir / "grades.jsonl")[before:]
    assert {g["rep"] for g in bought if g["arm"] == "with"} == {1, 2, 3}
    if change != "judges":  # a report keeps the panel that graded more reps
        assert (summary["rows"][0]["verdict"], summary["rows"][0]["arm_n"]["with"]) == ("REDUNDANT", 3)


def test_the_confirm_step_leaves_other_models_of_the_folder_alone(lab: _Lab, monkeypatch: pytest.MonkeyPatch):
    lab.reps, lab.models = 3, "opus-5.6"
    asked = _arm_scores(lab, monkeypatch, lambda model, treated, nth: not treated)
    lab.run(_plain_case())  # FRICTION for opus-5.6, and no confirm step
    asked.clear()
    lab.models, lab.confirm_reps = "sonnet-5.6", 6
    lab.run(_plain_case())
    assert {model for model, _ in asked} == {"sonnet-5.6"}
    assert len(asked) == 12
    assert matrix._load_active(lab.run_dir)[2] == {"c1/opus-5.6": 3, "c1/sonnet-5.6": 6}


@pytest.mark.parametrize("usd,judge_usd", [(0.1, 0.0), (0.0, 0.05)])
def test_the_cost_cap_stops_a_run_on_answers_and_on_grades(lab: _Lab, monkeypatch, usd: float, judge_usd: float):
    lab.reps, lab.max_usd = 6, 0.35
    asked = _arm_scores(lab, monkeypatch, lambda *_: True, usd, judge_usd)
    with pytest.raises(RuntimeError, match="Cost cap reached"):
        lab.run(_plain_case())
    assert matrix.folder_spend(lab.run_dir) <= 0.35 + 3 * max(usd, 2 * judge_usd) + 1e-9
    assert len(asked) < 12 or judge_usd


def test_the_confirm_step_of_a_fleet_shares_one_cap(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    lab = _Lab("fleet", tmp_path, monkeypatch)
    lab.reps, lab.confirm_reps = 1, 6
    asked = _arm_scores(lab, monkeypatch, lambda model, treated, nth: not treated, 0.0, 0.02)
    other = tmp_path / "fixtures" / "zz" / "suite.yaml"
    other.parent.mkdir()
    other.write_text(json.dumps({"specialist": "zz", "cases": [_plain_case()]}), encoding="utf-8")
    # one rep of both suites: 8 grades, 0.16 USD; the confirm step of one suite alone costs 0.40
    lab.max_usd = 0.30
    with pytest.raises(RuntimeError, match="Cost cap reached"):
        lab.run(_plain_case())
    spent = sum(matrix.folder_spend(tmp_path / "runs" / slug) for slug in ("lab", "zz"))
    assert 0.16 < spent <= 0.30 + 0.06, "a few calls that were under way may pass the cap"
    assert len(asked) > 4


def test_a_fall_of_exactly_the_limit_counts(tmp_path: Path):
    assert matrix.classify_delta(1.0, 0.8) == matrix.classify_delta(0.95, 0.75) == "FRICTION"
    _write_report_rows(tmp_path, [
        *_pair_rows({"without": [0.2] * 4, "old": [1.0] * 4, "with": [0.9] * 4}),
        # a model without an answer of the old text does not count
        *[r for r in _pair_rows({"without": [0.2] * 4, "old": [0.5] * 4, "with": [0.5, 0.5, 0.5, 0.0]}, "c2") if r[0] != "old" or r[5] != "neon"],
    ])
    assert [(p["delta"], p["verdict"]) for p in matrix.generate_report(tmp_path)["arm_pairs"]] == [(-0.1, "REGRESSED"), (0.0, "SAME")]


def test_a_friction_case_is_judged_by_the_mean_of_the_models():
    rows = [{"axis": "friction", "case_id": "c", "arm_means": {"without": x}} for x in (1.0, 0.5)]
    assert matrix.blunt_friction_notes(rows) and not matrix.blunt_friction_notes(rows[:1])
