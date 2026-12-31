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

/// The stderr of `operator <action>` for a text and a session that is not live: the text is checked first.
fn operator_error(action: &str, text: &str) -> String {
    use std::io::Write;
    use std::process::{Command, Stdio};

    let mut child = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
        .args(["operator", action])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let input = serde_json::json!({
        "key": "removed:151",
        "sessionId": "00000000-0000-4000-8000-000000000001",
        "text": text,
    });
    child
        .stdin
        .take()
        .unwrap()
        .write_all(input.to_string().as_bytes())
        .unwrap();
    let out = child.wait_with_output().unwrap();
    assert_eq!(out.status.code(), Some(2));
    String::from_utf8_lossy(&out.stderr).into_owned()
}

#[test]
fn operator_takes_16000_characters_and_refuses_one_more() {
    for action in ["ask", "send"] {
        // An emoji is 4 bytes and U+0001 is 6 bytes of JSON: characters are counted, and the input cap leaves room for them.
        for c in ["x", "\u{1F600}", "\u{1}"] {
            let err = operator_error(action, &c.repeat(16_000));
            assert!(
                err.contains("no live session matches the key and id"),
                "{err}"
            );
        }
        let err = operator_error(action, &"x".repeat(16_001));
        assert!(err.contains("1 to 16000 characters"), "{err}");
    }
}

/// The stderr of `operator ask` with this `readRoots` for a session that is not live.
fn roots_error(read_roots: serde_json::Value) -> String {
    use std::io::Write;
    use std::process::{Command, Stdio};

    let mut child = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
        .args(["operator", "ask"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let input = serde_json::json!({
        "key": "removed:151",
        "sessionId": "00000000-0000-4000-8000-000000000001",
        "text": "hello",
        "readRoots": read_roots,
    });
    child
        .stdin
        .take()
        .unwrap()
        .write_all(input.to_string().as_bytes())
        .unwrap();
    let out = child.wait_with_output().unwrap();
    assert_eq!(out.status.code(), Some(2));
    assert!(out.stdout.is_empty());
    String::from_utf8_lossy(&out.stderr).into_owned()
}

#[test]
fn operator_refuses_a_bad_root() {
    let dir = tempfile::tempdir().unwrap();
    let file = dir.path().join("file");
    std::fs::write(&file, "x").unwrap();
    let missing = dir.path().join("gone");
    std::fs::create_dir(dir.path().join("sub")).unwrap();
    for bad in [
        serde_json::json!([dir.path().join("sub/..")]),
        serde_json::json!(["src"]),
        serde_json::json!([""]),
        serde_json::json!([missing]),
        serde_json::json!([file]),
        serde_json::json!([dir.path(), "src"]),
        serde_json::json!([3]),
        serde_json::json!("/tmp"),
        serde_json::json!(null),
    ] {
        let err = roots_error(bad.clone());
        assert!(err.contains("readRoots"), "{bad}: {err}");
        assert!(!err.contains("no live session"), "{bad}: {err}");
    }
    // Control: a folder that exists passes the check, and so does the empty list (no reads); the
    // session is then looked up.
    for good in [serde_json::json!([dir.path()]), serde_json::json!([])] {
        let err = roots_error(good);
        assert!(err.contains("no live session matches"), "{err}");
    }
}

/// A process that the discovery takes for a Claude Code session: it is named `claude`, and its
/// pid is registered in the profile that its environment names. Killed on drop.
struct FakeSession(std::process::Child);

impl Drop for FakeSession {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

/// From stdin JSON to the fork: the folders reach the wrapper text and the guard command, and a
/// call without them is the pinned one.
#[test]
fn operator_ask_hands_its_roots_to_the_fork() {
    use session_bridge_mcp::ask::{lookup_prefix, WRAPPER_PREFIX};
    use std::io::Write;
    use std::os::unix::process::CommandExt;
    use std::process::{Command, Stdio};

    let dir = tempfile::tempdir().unwrap();
    let top = dir.path().canonicalize().unwrap();
    let cfg = top.join(".claude-fake");
    let repo = top.join("repo");
    std::fs::create_dir_all(cfg.join("sessions")).unwrap();
    std::fs::create_dir_all(&repo).unwrap();
    std::fs::write(cfg.join(".sb-test-config"), "").unwrap();
    let session = FakeSession(
        Command::new("sleep")
            .arg0("claude")
            .arg("60")
            .env("CLAUDE_CONFIG_DIR", &cfg)
            .current_dir(&repo)
            .spawn()
            .unwrap(),
    );
    let pid = session.0.id();
    let id = "00000000-0000-4000-8000-000000000002";
    std::fs::write(
        cfg.join("sessions").join(format!("{pid}.json")),
        serde_json::json!({"pid": pid, "sessionId": id}).to_string(),
    )
    .unwrap();

    let ask = |read_roots: Option<&[&std::path::Path]>| {
        let mut input = serde_json::json!({
            "key": format!("fake:{pid}"), "sessionId": id, "text": "hello @/x",
        });
        if let Some(roots) = read_roots {
            input["readRoots"] = serde_json::json!(roots);
        }
        let mut child = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
            .args(["operator", "ask"])
            .env(
                "SESSION_BRIDGE_CLAUDE_BIN",
                concat!(env!("CARGO_MANIFEST_DIR"), "/tests/fixtures/fake-claude.sh"),
            )
            .env("CLAUDE_CONFIG_DIR", &cfg)
            .env("HOME", &top)
            .env("XDG_STATE_HOME", top.join("state"))
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        child
            .stdin
            .take()
            .unwrap()
            .write_all(input.to_string().as_bytes())
            .unwrap();
        let out = child.wait_with_output().unwrap();
        assert!(
            out.status.success(),
            "{}",
            String::from_utf8_lossy(&out.stderr)
        );
        std::fs::read_to_string(cfg.join("fake-out.txt")).unwrap()
    };

    let call = ask(Some(&[&repo]));
    let flag = format!("fork-guard --read-root '{}' || exit 2", repo.display());
    assert!(call.contains(&flag), "{call}");
    let prompt = format!(
        "-- {}hello @ /x",
        lookup_prefix(std::slice::from_ref(&repo))
    );
    assert!(call.contains(&prompt), "{call}");

    let call = ask(Some(&[]));
    assert!(call.contains("fork-guard --no-reads || exit 2"), "{call}");
    let prompt = format!("-- {WRAPPER_PREFIX}hello @ /x");
    assert!(call.contains(&prompt), "{call}");

    let call = ask(None);
    assert!(call.contains("fork-guard || exit 2"), "{call}");
    assert!(
        call.contains(&format!("-- {WRAPPER_PREFIX}hello @/x")),
        "{call}"
    );
}
