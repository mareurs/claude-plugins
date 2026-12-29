use session_bridge_mcp::{
    codex::CodexEndpoint,
    codex_process::{ask_codex, parse_answer, run_bounded},
};
use std::{
    fs,
    os::unix::fs::PermissionsExt,
    path::{Path, PathBuf},
    time::Duration,
};
use tokio::process::Command;
const A: &str = "11111111-1111-7111-8111-111111111111";
const B: &str = "22222222-2222-7222-8222-222222222222";
fn target(root: &Path) -> CodexEndpoint {
    let host = root.join("proc/20");
    fs::create_dir_all(host.join("fd")).unwrap();
    let transcript = root.join(format!("rollout-2026-11-16T10-00-00-{A}.jsonl"));
    fs::write(&transcript, "").unwrap();
    fs::write(host.join("cmdline"), b"codex\0app-server\0").unwrap();
    fs::write(
        host.join("environ"),
        format!("CODEX_HOME={}\0", root.display()),
    )
    .unwrap();
    let mut fields = ["0"; 22];
    fields[0] = "S";
    fields[19] = "99";
    fs::write(
        host.join("stat"),
        format!("20 (codex) {}", fields.join(" ")),
    )
    .unwrap();
    let fd = host.join("fd/3");
    let _ = fs::remove_file(&fd);
    std::os::unix::fs::symlink(&transcript, fd).unwrap();
    CodexEndpoint {
        config_dir: root.to_path_buf(),
        pid: 20,
        session_id: A.into(),
        transcript_path: transcript,
        cwd: Some(root.to_path_buf()),
        name: None,
        generation: Some("99".into()),
    }
}
fn roots(root: &Path) -> session_bridge_mcp::endpoints::Roots {
    session_bridge_mcp::endpoints::Roots {
        proc_root: root.join("proc"),
        socks: root.join("socks"),
    }
}
#[tokio::test]
async fn refuses_unloaded_fork_before_spawning_the_cli() {
    let d = tempfile::tempdir().unwrap();
    let endpoint = target(d.path());
    fs::remove_file(d.path().join("proc/20/fd/3")).unwrap();
    let marker = d.path().join("spawned");
    let bin = exe(
        d.path(),
        &format!(
            "open({:?},'w').write('spawned')\nprint({:?})",
            marker,
            output("bad")
        ),
    );
    let error = ask_codex(&bin, &endpoint, &roots(d.path()), "q", None, 5, d.path())
        .await
        .unwrap_err();
    assert!(error.to_string().contains("no longer loaded"), "{error}");
    assert!(!marker.exists());
}

fn exe(root: &Path, body: &str) -> PathBuf {
    let path = root.join("fake-codex");
    fs::write(&path, format!("#!/usr/bin/env python3\n{body}\n")).unwrap();
    fs::set_permissions(&path, fs::Permissions::from_mode(0o755)).unwrap();
    path
}
fn output(answer: &str) -> String {
    format!(
        "{}\n{}\n{}\n",
        serde_json::json!({"type":"thread.started","thread_id":B}),
        serde_json::json!({"type":"item.completed","item":{"type":"agent_message","text":answer}}),
        serde_json::json!({"type":"turn.completed","usage":{"input_tokens":12,"output_tokens":4}})
    )
}
#[test]
fn requires_completed_answer_and_rejects_failed_or_truncated_streams() {
    let good = output("reply");
    let (answer, usage, thread) = parse_answer(&good).unwrap();
    assert_eq!(answer, "reply");
    assert_eq!(usage.unwrap()["input_tokens"], 12);
    assert_eq!(thread, B);
    for bad in ["","{\"type\":\"item.completed\",\"item\":{\"type\":\"agent_message\",\"text\":\"partial\"}}\n",
        "{\"type\":\"turn.completed\"}\n", "{\"type\":\"turn.failed\",\"error\":{\"message\":\"oops\"}}\n",
        "{\"type\":\"item.completed\"", "{\"type\":\"error\",\"message\":\"bad\"}\n"] {assert!(parse_answer(bad).is_err(),"{bad}");}
    assert!(parse_answer(&(good + "{")).is_err());
}

#[test]
fn rejects_answer_when_turn_completion_is_missing() {
    let incomplete = format!(
        "{}\n{}\n",
        serde_json::json!({"type":"thread.started","thread_id":B}),
        serde_json::json!({"type":"item.completed","item":{"type":"agent_message","text":"plausible but unfinished"}})
    );
    assert!(parse_answer(&incomplete)
        .unwrap_err()
        .to_string()
        .contains("completed turn"));
}

#[test]
fn isolated_forks_remove_callers_credentials_and_endpoint_overrides() {
    let cmd = session_bridge_mcp::codex_process::isolated_command(
        Path::new("/absolute/codex"),
        Path::new("/target/.codex"),
        Path::new("/tmp"),
    )
    .unwrap();
    let env: std::collections::HashMap<_, _> = cmd.as_std().get_envs().collect();
    for key in [
        "OPENAI_API_KEY",
        "CODEX_API_KEY",
        "CODEX_ACCESS_TOKEN",
        "OPENAI_BASE_URL",
        "CHATGPT_BASE_URL",
    ] {
        assert_eq!(env.get(std::ffi::OsStr::new(key)), Some(&None), "{key}");
    }
}

#[tokio::test]
async fn fork_is_ephemeral_read_only_no_hooks_or_plugins_with_literal_arguments() {
    let d = tempfile::tempdir().unwrap();
    let bin = exe(
        d.path(),
        r#"import os,sys,json
answer=json.dumps({'argv':sys.argv[1:],'home':os.environ.get('CODEX_HOME'),'child':os.environ.get('SESSION_BRIDGE_CHILD'),'cwd':os.getcwd()})
print(json.dumps({'type':'thread.started','thread_id':'22222222-2222-7222-8222-222222222222'}))
print(json.dumps({'type':'item.completed','item':{'type':'agent_message','text':answer}}))
print(json.dumps({'type':'turn.completed','usage':{'input_tokens':176625,'cached_input_tokens':89216,'output_tokens':200}}))"#,
    );
    let question = format!(
        "literal {0}touch BAD{0} $(touch BAD) 'quotes'\nsecond line",
        char::from(96)
    );
    let model = "model-id";
    let result = ask_codex(
        &bin,
        &target(d.path()),
        &roots(d.path()),
        &question,
        Some(model),
        5,
        d.path(),
    )
    .await
    .unwrap();
    let data: serde_json::Value = serde_json::from_str(&result.answer).unwrap();
    let argv: Vec<String> = serde_json::from_value(data["argv"].clone()).unwrap();
    for flag in [
        "--ignore-user-config",
        "--ignore-rules",
        "--ephemeral",
        "--json",
    ] {
        assert!(argv.iter().any(|a| a == flag), "{flag}");
    }
    for pair in [
        ["--sandbox", "read-only"],
        ["--disable", "hooks"],
        ["--disable", "plugins"],
        ["-c", "approval_policy=\"never\""],
        ["--model", model],
    ] {
        assert!(argv.windows(2).any(|a| a == pair), "{pair:?}");
    }
    assert!(argv.windows(2).any(|a| a == ["fork", A]));
    assert!(argv.last().unwrap().contains(&question));
    assert_eq!(data["home"], d.path().to_str().unwrap());
    assert_eq!(data["child"], "1");
    assert_ne!(data["cwd"], d.path().to_str().unwrap());
    assert_eq!(result.cost_usd, None);
    // The CLI reports inherited history plus this turn. Neither public output nor
    // the accounting log can use that number as the cost of the ask.
    let response = serde_json::to_value(&result).unwrap();
    let log = std::fs::read_to_string(d.path().join("codex-asks.jsonl")).unwrap();
    let log_entry: serde_json::Value = serde_json::from_str(&log).unwrap();
    assert_eq!(response.get("usage"), Some(&serde_json::Value::Null));
    assert_eq!(log_entry.get("usage"), Some(&serde_json::Value::Null));
    assert_eq!(log_entry["ok"], true);
    assert_eq!(log_entry["fork_thread_id"], B);
    assert_eq!(log_entry.get("error"), None);
    assert!(!d.path().join("BAD").exists());
}

/// Another thread in the same profile: its row must never be read for the target.
const C: &str = "33333333-3333-7333-8333-333333333333";
/// The thread rows Codex keeps in `state_5.sqlite`: only the columns the bridge reads. A second
/// row for another thread carries values that no assertion accepts.
fn state_db(root: &Path, provider: &str, model: &str, effort: Option<&str>) {
    let conn = rusqlite::Connection::open(root.join("state_5.sqlite")).unwrap();
    conn.execute_batch(
        "CREATE TABLE threads (id TEXT PRIMARY KEY, model_provider TEXT, model TEXT, reasoning_effort TEXT)",
    )
    .unwrap();
    for (id, provider, model, effort) in [
        (C, "openai", "wrong-model", Some("low")),
        (A, provider, model, effort),
    ] {
        conn.execute(
            "INSERT INTO threads (id, model_provider, model, reasoning_effort) VALUES (?1, ?2, ?3, ?4)",
            rusqlite::params![id, provider, model, effort],
        )
        .unwrap();
    }
}
/// The argv a fork gets, through a fake codex that answers with its own argv.
async fn fork_argv(root: &Path, model: Option<&str>) -> Vec<String> {
    let bin = exe(
        root,
        r#"import sys,json
print(json.dumps({'type':'thread.started','thread_id':'22222222-2222-7222-8222-222222222222'}))
print(json.dumps({'type':'item.completed','item':{'type':'agent_message','text':json.dumps(sys.argv[1:])}}))
print(json.dumps({'type':'turn.completed','usage':{'input_tokens':7,'output_tokens':2}}))"#,
    );
    let result = ask_codex(&bin, &target(root), &roots(root), "q", model, 5, root)
        .await
        .unwrap();
    serde_json::from_str(&result.answer).unwrap()
}
fn has_pair(argv: &[String], pair: [&str; 2]) -> bool {
    argv.windows(2).any(|a| a == pair)
}
fn sends_effort(argv: &[String]) -> bool {
    argv.iter().any(|a| a.contains("model_reasoning_effort"))
}
fn sends_model(argv: &[String]) -> bool {
    argv.iter().any(|a| a == "--model")
}
/// Both options precede the `fork` subcommand, or codex reads them as fork arguments.
fn before_fork(argv: &[String], value: &str) -> bool {
    let fork = argv.iter().position(|a| a == "fork").unwrap();
    argv.iter()
        .position(|a| a == value)
        .is_some_and(|i| i < fork)
}
// `--ignore-user-config` drops the user's model and effort; a fork with another effort misses
// the source thread's prompt cache (measured 2026-12-07: 22,144 of 71,140 cached without the
// effort, 63,616 with it). So the fork takes both from the source thread.
#[tokio::test]
async fn fork_takes_the_source_threads_model_and_effort_when_no_model_is_named() {
    for (model, effort) in [("gpt-6.2-sol", "high"), ("gpt-test-9", "xhigh")] {
        let d = tempfile::tempdir().unwrap();
        state_db(d.path(), "openai", model, Some(effort));
        let argv = fork_argv(d.path(), None).await;
        let flag = format!("model_reasoning_effort=\"{effort}\"");
        assert!(has_pair(&argv, ["--model", model]), "{argv:?}");
        assert!(has_pair(&argv, ["-c", &flag]), "{argv:?}");
        assert!(
            before_fork(&argv, model) && before_fork(&argv, &flag),
            "{argv:?}"
        );
    }
}
#[tokio::test]
async fn a_named_model_keeps_the_source_effort_only_when_it_is_the_source_model() {
    let d = tempfile::tempdir().unwrap();
    state_db(d.path(), "openai", "gpt-test-9", Some("xhigh"));
    let other = fork_argv(d.path(), Some("other-model")).await;
    assert!(has_pair(&other, ["--model", "other-model"]), "{other:?}");
    assert!(!other.iter().any(|a| a == "gpt-test-9"), "{other:?}");
    assert!(!sends_effort(&other), "{other:?}");
    let same = fork_argv(d.path(), Some("gpt-test-9")).await;
    assert!(has_pair(&same, ["--model", "gpt-test-9"]), "{same:?}");
    assert!(
        has_pair(&same, ["-c", "model_reasoning_effort=\"xhigh\""]),
        "{same:?}"
    );
}
#[tokio::test]
async fn a_source_thread_without_an_effort_sends_only_its_model() {
    let d = tempfile::tempdir().unwrap();
    state_db(d.path(), "openai", "gpt-test-9", None);
    let argv = fork_argv(d.path(), None).await;
    assert!(has_pair(&argv, ["--model", "gpt-test-9"]), "{argv:?}");
    assert!(!sends_effort(&argv), "{argv:?}");
}
// `--ignore-user-config` leaves the fork on the openai provider; another provider's model
// would fail there, so the fork keeps codex's default, as before.
#[tokio::test]
async fn a_thread_on_another_provider_leaves_the_fork_on_codex_defaults() {
    let d = tempfile::tempdir().unwrap();
    state_db(d.path(), "ollama", "llama3.1", Some("high"));
    let argv = fork_argv(d.path(), None).await;
    assert!(!sends_model(&argv) && !sends_effort(&argv), "{argv:?}");
}
#[tokio::test]
async fn no_state_row_leaves_the_fork_on_codex_defaults() {
    let d = tempfile::tempdir().unwrap();
    let argv = fork_argv(d.path(), None).await;
    assert!(!sends_model(&argv) && !sends_effort(&argv), "{argv:?}");
}
#[tokio::test]
async fn unsafe_stored_values_are_never_sent() {
    let long_model = "m".repeat(129);
    let long_effort = "e".repeat(33);
    for (model, effort) in [
        ("-c", Some("high")),
        ("gpt x", Some("high")),
        ("", Some("high")),
        (long_model.as_str(), Some("high")),
        (
            "gpt-test-9",
            Some("high\" -c sandbox_mode=\"danger-full-access"),
        ),
        ("gpt-test-9", Some("high\"x")),
        ("gpt-test-9", Some("High")),
        ("gpt-test-9", Some("")),
        ("gpt-test-9", Some(long_effort.as_str())),
    ] {
        let d = tempfile::tempdir().unwrap();
        state_db(d.path(), "openai", model, effort);
        let argv = fork_argv(d.path(), None).await;
        assert!(!argv.iter().any(|a| a.contains("danger")), "{argv:?}");
        assert!(!sends_effort(&argv), "{model:?} {effort:?} {argv:?}");
        if model == "gpt-test-9" {
            assert!(has_pair(&argv, ["--model", "gpt-test-9"]), "{argv:?}");
        } else {
            // An unsafe model drops both: the effort belongs to that model.
            assert!(!sends_model(&argv), "{model:?} {argv:?}");
        }
    }
    // The longest accepted values still pass.
    let d = tempfile::tempdir().unwrap();
    let (model, effort) = ("m".repeat(128), "e".repeat(32));
    state_db(d.path(), "openai", &model, Some(&effort));
    let argv = fork_argv(d.path(), None).await;
    assert!(has_pair(&argv, ["--model", &model]), "{argv:?}");
    assert!(sends_effort(&argv), "{argv:?}");
}

#[tokio::test]
async fn successful_looking_output_with_nonzero_exit_is_failure() {
    let d = tempfile::tempdir().unwrap();
    let body = format!("import sys\nprint({:?})\nsys.exit(3)", output("plausible"));
    let bin = exe(d.path(), &body);
    assert!(ask_codex(
        &bin,
        &target(d.path()),
        &roots(d.path()),
        "q",
        None,
        5,
        d.path()
    )
    .await
    .is_err());
}
/// The rows of the Codex ask log.
fn log_rows(state: &Path) -> Vec<serde_json::Value> {
    fs::read_to_string(state.join("codex-asks.jsonl"))
        .unwrap_or_default()
        .lines()
        .map(|l| serde_json::from_str(l).unwrap())
        .collect()
}
#[tokio::test]
async fn a_failed_or_dropped_ask_leaves_one_row_with_its_error() {
    let nonzero = format!("import sys\nprint({:?})\nsys.exit(3)", output("x"));
    let same_thread = format!("print({:?})", output("x").replace(B, A));
    for (body, timeout_s, error) in [
        (nonzero.as_str(), 30, "failed"),
        ("print('no json')", 30, "no answer"),
        (same_thread.as_str(), 30, "no fork"),
        ("print('x' * 2000000)", 30, "no output"),
        ("import time\ntime.sleep(60)", 1, "timeout"),
        ("import time\ntime.sleep(60)", 30, "cancelled"),
    ] {
        let d = tempfile::tempdir().unwrap();
        let root = d.path();
        let bin = exe(root, body);
        let (target, roots) = (target(root), roots(root));
        let ask = ask_codex(&bin, &target, &roots, "q", None, timeout_s, root);
        let patience = if error == "cancelled" { 1 } else { 40 };
        let ended = tokio::time::timeout(Duration::from_secs(patience), ask).await;
        assert_eq!(ended.is_err(), error == "cancelled", "{body}");
        assert!(!matches!(ended, Ok(Ok(_))), "{body}");
        let rows = log_rows(root);
        assert_eq!(rows.len(), 1, "{body}: {rows:?}");
        assert_eq!(rows[0]["ok"], false, "{rows:?}");
        assert_eq!(rows[0]["error"], error, "{rows:?}");
        assert!(rows[0]["fork_thread_id"].is_null(), "{rows:?}");
        assert!(rows[0]["cost_usd"].is_null(), "{rows:?}");
    }
}
#[tokio::test]
async fn refuses_same_thread_id_and_relative_program() {
    let d = tempfile::tempdir().unwrap();
    let bin = exe(d.path(), &format!("print({:?})", output("x").replace(B, A)));
    assert!(ask_codex(
        &bin,
        &target(d.path()),
        &roots(d.path()),
        "q",
        None,
        5,
        d.path()
    )
    .await
    .is_err());
    assert!(ask_codex(
        Path::new("relative"),
        &target(d.path()),
        &roots(d.path()),
        "q",
        None,
        5,
        d.path()
    )
    .await
    .is_err());
}
#[tokio::test]
async fn bounds_output_and_time_and_kills_descendants() {
    let d = tempfile::tempdir().unwrap();
    let marker = d.path().join("leaked");
    let bin=exe(d.path(),&format!("import os,time\nif os.fork()==0:\n time.sleep(1);open({:?},'w').write('bad');os._exit(0)\ntime.sleep(10)",marker.to_str().unwrap()));
    let mut cmd = Command::new(&bin);
    let start = std::time::Instant::now();
    assert!(run_bounded(&mut cmd, Duration::from_millis(100))
        .await
        .is_err());
    assert!(start.elapsed() < Duration::from_secs(2));
    tokio::time::sleep(Duration::from_millis(1100)).await;
    assert!(
        !marker.exists(),
        "timed-out subprocess descendants survived"
    );
    let bin = exe(d.path(), "print('x'*2000000)");
    assert!(run_bounded(&mut Command::new(bin), Duration::from_secs(3))
        .await
        .is_err());
}
