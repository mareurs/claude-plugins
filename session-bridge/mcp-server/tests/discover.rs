use std::io::{BufRead, BufReader, Read, Write};
use std::process::{Command, Stdio};

#[test]
fn copilot_inline_discovery_lists_and_calls_tools() {
    let mut child = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
        .arg("serve")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .env("CODEX_THREAD_ID", "00000000-0000-0000-0000-000000000000")
        .env("CODEX_HOME", "/nonexistent")
        .env_remove("CLAUDE_CODE_SESSION_ID")
        .spawn()
        .unwrap();
    let mut stdin = child.stdin.take().unwrap();
    let mut stdout = BufReader::new(child.stdout.take().unwrap());
    let mut responses: Vec<serde_json::Value> = Vec::new();
    for line in [
        r#"{"jsonrpc":"2.0","id":0,"method":"server/discover"}"#,
        r#"{"jsonrpc":"2.0","id":1,"method":"tools/list"}"#,
        r#"{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_sessions","arguments":{"all":false}}}"#,
        r#"{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"ask_session","arguments":{"target":"missing-session","question":"probe"}}}"#,
    ] {
        writeln!(stdin, "{line}").unwrap();
        stdin.flush().unwrap();
        let mut response = String::new();
        stdout.read_line(&mut response).unwrap();
        responses.push(serde_json::from_str(&response).unwrap());
    }
    drop(stdin);
    let status = child.wait().unwrap();
    let mut stderr = String::new();
    child
        .stderr
        .take()
        .unwrap()
        .read_to_string(&mut stderr)
        .unwrap();
    assert!(status.success(), "server failed: {}", stderr);
    assert_eq!(responses.len(), 4);
    assert_eq!(responses[0]["id"], 0);
    assert_eq!(responses[0]["result"]["resultType"], "complete");
    assert_eq!(responses[1]["id"], 1);
    assert!(responses[1]["result"]["tools"]
        .as_array()
        .unwrap()
        .iter()
        .any(|tool| tool["name"] == "ask_session"));
    assert_eq!(responses[2]["id"], 2);
    assert_eq!(responses[2]["result"]["isError"], false);
    let text = responses[2]["result"]["content"][0]["text"]
        .as_str()
        .unwrap();
    assert!(!text.contains("Caller identity unavailable"), "{text}");
    assert_eq!(responses[3]["error"]["code"], -32603);
    // Which refusal this is depends on the host process tree (a Claude Code ancestor answers as
    // the caller, so the target lookup fails instead). The Codex refusal has its own test in
    // tests/sessions.rs; here the call must end in an error that says why.
    let text = responses[3]["error"]["message"].as_str().unwrap();
    assert!(!text.is_empty(), "{text}");
}

/// A server that Claude Code started has `CLAUDE_CODE_SESSION_ID`; the Copilot marker that the
/// stdio loop adds after `server/discover` must not turn it into the caller `copilot:<pid>`.
#[test]
fn a_claude_code_server_is_not_taken_for_the_copilot_host() {
    let mut child = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
        .arg("serve")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .env(
            "CLAUDE_CODE_SESSION_ID",
            "00000000-0000-0000-0000-00000000dead",
        )
        .env("CLAUDECODE", "1")
        .env("CODEX_HOME", "/nonexistent")
        .env_remove("CODEX_THREAD_ID")
        .spawn()
        .unwrap();
    let mut stdin = child.stdin.take().unwrap();
    let mut stdout = BufReader::new(child.stdout.take().unwrap());
    let mut responses: Vec<serde_json::Value> = Vec::new();
    for line in [
        r#"{"jsonrpc":"2.0","id":0,"method":"server/discover"}"#,
        r#"{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_sessions","arguments":{"all":false}}}"#,
    ] {
        writeln!(stdin, "{line}").unwrap();
        stdin.flush().unwrap();
        let mut response = String::new();
        stdout.read_line(&mut response).unwrap();
        responses.push(serde_json::from_str(&response).unwrap());
    }
    drop(stdin);
    child.wait().unwrap();
    let text = responses[1]["result"]["content"][0]["text"]
        .as_str()
        .unwrap();
    // With the Copilot identity the caller is in no row and nothing is reported missing. A real
    // identity is either found (a `(you)` row, when a Claude process holds this run) or reported.
    assert!(
        text.contains("(you)") || text.contains("Caller identity unavailable"),
        "{text}"
    );
}
