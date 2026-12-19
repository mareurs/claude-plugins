//! `session-bridge fork-guard`: the `PreToolUse` hook that limits a fork (README, Fork limits).
use session_bridge_mcp::ask::fork_settings;
use std::io::Write;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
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
    out.status.code() == Some(2)
        && String::from_utf8_lossy(&out.stderr).contains("is not allowed in a fork")
}

#[test]
fn the_three_reads_go_on() {
    for tool in ["Read", "Grep", "Glob"] {
        let out = guard(format!(r#"{{"tool_name":"{tool}","tool_input":{{}}}}"#).as_bytes());
        assert_eq!(out.status.code(), Some(0), "{tool}");
        assert!(
            out.stdout.is_empty() && out.stderr.is_empty(),
            "{tool}: {out:?}"
        );
    }
}

#[test]
fn every_other_tool_is_denied() {
    for tool in [
        "Bash",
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
    assert!(out.status.success(), "{out:?}");
}

/// Runs the hook command of `fork_settings` as Claude Code does, through `/bin/sh -c`.
fn hook_exit(exe: &Path, tool: &str) -> Option<i32> {
    let v: serde_json::Value = serde_json::from_str(&fork_settings(exe).unwrap()).unwrap();
    let hook = &v["hooks"]["PreToolUse"][0]["hooks"][0];
    assert_eq!(hook["onFailure"], "block");
    run_hook(hook["command"].as_str().unwrap(), tool)
}

fn run_hook(command: &str, tool: &str) -> Option<i32> {
    let mut child = Command::new("/bin/sh")
        .args(["-c", command])
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    // A guard that died does not read its input.
    let _ = write!(child.stdin.take().unwrap(), r#"{{"tool_name":"{tool}"}}"#);
    child.wait().unwrap().code()
}

fn script(dir: &Path, body: &str) -> PathBuf {
    let p = dir.join("a guard");
    std::fs::write(&p, format!("#!/bin/sh\n{body}\n")).unwrap();
    std::fs::set_permissions(&p, std::fs::Permissions::from_mode(0o755)).unwrap();
    p
}

#[test]
fn the_hook_command_blocks_a_denied_tool_and_lets_a_read_go_on() {
    let exe = Path::new(env!("CARGO_BIN_EXE_session-bridge"));
    assert_eq!(hook_exit(exe, "Read"), Some(0));
    assert_eq!(hook_exit(exe, "SendMessage"), Some(2));
}

#[test]
fn a_guard_that_fails_or_goes_away_blocks_even_a_read() {
    let dir = tempfile::tempdir().unwrap();
    for body in ["exit 1", "exit 101", "kill -9 $$"] {
        assert_eq!(
            hook_exit(&script(dir.path(), body), "Read"),
            Some(2),
            "{body}"
        );
    }
    let exe = script(dir.path(), "exit 0");
    let v: serde_json::Value = serde_json::from_str(&fork_settings(&exe).unwrap()).unwrap();
    std::fs::remove_file(&exe).unwrap();
    let command = v["hooks"]["PreToolUse"][0]["hooks"][0]["command"]
        .as_str()
        .unwrap();
    assert_eq!(run_hook(command, "Read"), Some(2), "gone after the check");
}
