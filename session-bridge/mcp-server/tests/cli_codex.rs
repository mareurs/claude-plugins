#[test]
fn sessions_cli_exposes_structured_discovery_without_a_model_call() {
    let out = std::process::Command::new(env!("CARGO_BIN_EXE_session-bridge"))
        .args(["sessions", "--json"])
        .output()
        .unwrap();
    assert!(
        out.status.success(),
        "{}",
        String::from_utf8_lossy(&out.stderr)
    );
    let value: serde_json::Value = serde_json::from_slice(&out.stdout).unwrap();
    assert!(value.is_array());
    for row in value.as_array().unwrap() {
        assert!(row["key"].is_string());
        assert!(row["harness"].is_string());
        assert!(row.get("name").is_some(), "name key missing: {row}");
        assert!(row.get("status").is_some(), "status key missing: {row}");
    }
}

#[test]
fn operator_requires_an_exact_live_key_and_session_id() {
    use std::io::Write;
    use std::process::{Command, Stdio};

    for action in ["ask", "send"] {
        let mut child = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
            .args(["operator", action])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        child.stdin.take().unwrap().write_all(
            br#"{"key":"removed:151","sessionId":"00000000-0000-4000-8000-000000000001","text":"hello"}"#,
        ).unwrap();
        let out = child.wait_with_output().unwrap();
        assert_eq!(out.status.code(), Some(2));
        assert!(out.stdout.is_empty());
        let err = String::from_utf8_lossy(&out.stderr);
        assert!(
            err.contains("no live session matches the key and id"),
            "{err}"
        );
    }
}
