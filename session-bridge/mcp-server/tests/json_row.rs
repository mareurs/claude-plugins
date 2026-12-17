use session_bridge_mcp::{codex::CodexEndpoint, sessions::Session};
use std::path::PathBuf;

fn codex(name: Option<&str>) -> Session {
    Session::Codex(CodexEndpoint {
        config_dir: PathBuf::from("/h/.codex"),
        pid: 7,
        session_id: "11111111-1111-7111-8111-111111111111".into(),
        transcript_path: PathBuf::from("/h/.codex/rollout.jsonl"),
        cwd: Some(PathBuf::from("/w")),
        name: name.map(String::from),
        generation: None,
    })
}

/// `sessions --json` carries the same `name` and `status` that list_sessions prints, so overseer
/// can name a Codex thread. A loaded Codex thread has status "loaded".
#[test]
fn a_codex_json_row_carries_name_and_status_loaded() {
    let row = codex(Some("Guardian review")).json_row();
    assert_eq!(row["name"], "Guardian review");
    assert_eq!(row["status"], "loaded");
}

/// The keys exist for every row; an unknown name is null, never absent.
#[test]
fn a_nameless_codex_json_row_has_a_null_name() {
    let row = codex(None).json_row();
    assert!(row.as_object().unwrap().contains_key("name"));
    assert!(row["name"].is_null());
    assert_eq!(row["status"], "loaded");
}
