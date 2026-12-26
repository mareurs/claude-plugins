//! An MCP `post_notice` broadcast resolves its caller among Claude Code and Codex sessions only: it
//! never runs OpenCode discovery (no `opencode` process, no service start). One addressed to an
//! OpenCode session finds it, so that the refusal can name `send_message`. Own test binary because
//! it sets process environment.
use serde_json::json;
use session_bridge_mcp::{endpoints::Roots, server::post_notice_sessions, sessions::Session};
use std::{fs, path::Path};

#[tokio::test]
async fn post_notice_discovers_opencode_only_for_a_target_there() {
    let d = tempfile::tempdir().unwrap();
    let state = d.path().join("state");
    fs::create_dir_all(&state).unwrap();
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_millis() as i64;
    let row = json!({"id": "ses_live1", "title": "t", "time": {"updated": now}});
    let script = json!({
        "GET /api/session?limit=100": {"out": json!({"data": [row]}).to_string()},
        "GET /api/session/active": {"out": "{\"data\":{}}"},
    });
    fs::write(state.join("script.json"), script.to_string()).unwrap();
    let fixture = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/fake-opencode.py");
    let bin = d.path().join("opencode");
    std::os::unix::fs::symlink(&fixture, &bin).unwrap();
    fs::create_dir_all(d.path().join("xdg/opencode")).unwrap();
    std::env::set_var("SESSION_BRIDGE_OPENCODE_BIN", &bin);
    std::env::set_var("XDG_DATA_HOME", d.path().join("xdg"));
    let roots = Roots {
        proc_root: d.path().join("proc"),
        socks: d.path().join("socks"),
    };
    let env = |k: &str| std::env::var(k).ok();
    let (sessions, _) = post_notice_sessions(&roots, &env, None).await;
    assert!(!sessions.iter().any(|s| matches!(s, Session::OpenCode(_))));
    assert!(
        !state.join("argv.log").exists(),
        "opencode was invoked: {:?}",
        fs::read_to_string(state.join("argv.log"))
    );

    let (sessions, notes) = post_notice_sessions(&roots, &env, Some("ses_live1")).await;
    assert!(
        sessions.iter().any(|s| s.session_id() == "ses_live1"),
        "{notes:?}"
    );
}
