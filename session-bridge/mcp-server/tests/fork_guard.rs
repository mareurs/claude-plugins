//! `session-bridge fork-guard`: the `PreToolUse` hook that limits a fork (README, Fork limits).
use std::io::Write;
use std::process::{Command, Output, Stdio};

fn guard(stdin: &[u8]) -> Output {
    let mut child = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
        .arg("fork-guard")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    child.stdin.take().unwrap().write_all(stdin).unwrap();
    child.wait_with_output().unwrap()
}

fn denied(out: &Output) -> bool {
    let v: serde_json::Value = match serde_json::from_slice(&out.stdout) {
        Ok(v) => v,
        Err(_) => return false,
    };
    let h = &v["hookSpecificOutput"];
    out.status.code() == Some(0)
        && h["hookEventName"] == "PreToolUse"
        && h["permissionDecision"] == "deny"
        && h["permissionDecisionReason"]
            .as_str()
            .is_some_and(|r| r.contains("is not allowed in a fork"))
}

#[test]
fn the_reads_and_bash_go_on_to_the_permission_rule() {
    for tool in ["Read", "Grep", "Glob", "Bash"] {
        let out = guard(format!(r#"{{"tool_name":"{tool}","tool_input":{{}}}}"#).as_bytes());
        assert_eq!(out.status.code(), Some(0), "{tool}");
        // No decision at all: an `allow` here would skip `dontAsk`, and Bash could then write.
        assert!(out.stdout.is_empty(), "{tool}: {out:?}");
    }
}

#[test]
fn every_other_tool_is_denied() {
    for tool in [
        "SendMessage",
        "RemoteTrigger",
        "PushNotification",
        "Agent",
        "ToolSearch",
        "Write",
        "WebFetch",
        "mcp__x__Read",
        "read",
        "Read ",
        "",
    ] {
        let out = guard(format!(r#"{{"tool_name":"{tool}"}}"#).as_bytes());
        assert!(denied(&out), "{tool}: {out:?}");
    }
}

#[test]
fn a_call_the_guard_cannot_read_is_denied() {
    for raw in [
        &b""[..],
        b"not json",
        b"{}",
        br#"{"tool_name":7}"#,
        b"\xff\xfe",
    ] {
        assert!(denied(&guard(raw)), "{raw:?}");
    }
}

#[test]
fn a_long_input_of_a_read_is_still_read() {
    let raw = format!(
        r#"{{"tool_input":{{"pattern":"{}"}},"tool_name":"Grep"}}"#,
        "a".repeat(3 * 1024 * 1024)
    );
    let out = guard(raw.as_bytes());
    assert!(out.status.success() && out.stdout.is_empty());
}
