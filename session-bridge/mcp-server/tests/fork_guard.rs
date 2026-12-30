//! `session-bridge fork-guard`: the `PreToolUse` hook that limits a fork (README, Fork limits).
use serde_json::{json, Value};
use session_bridge_mcp::ask::fork_settings;
use std::ffi::OsStr;
use std::io::Write;
use std::os::unix::fs::{symlink, PermissionsExt};
use std::path::{Path, PathBuf};
use std::process::{Command, Output, Stdio};

fn guard(stdin: &[u8]) -> Output {
    guard_in(&[], stdin)
}

fn guard_in(roots: &[&Path], stdin: &[u8]) -> Output {
    let args: Vec<&OsStr> = roots
        .iter()
        .flat_map(|r| [OsStr::new("--read-root"), r.as_os_str()])
        .collect();
    guard_args(&args, stdin)
}

fn guard_args(args: &[&OsStr], stdin: &[u8]) -> Output {
    let mut child = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
        .arg("fork-guard")
        .args(args)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    // A guard that denies for its arguments may exit before it reads.
    let _ = child.stdin.take().unwrap().write_all(stdin);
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

/// `repo`, the one root of most tests, beside `repo-old`, which shares its prefix.
struct Tree {
    _dir: tempfile::TempDir,
    top: PathBuf,
    repo: PathBuf,
}

fn tree() -> Tree {
    let dir = tempfile::tempdir().unwrap();
    let top = dir.path().canonicalize().unwrap();
    for file in [
        "repo/src/a.rs",
        "repo/src/private",
        "repo/src/id_allocator.rs",
        "repo/.env",
        "repo/.env.local",
        "repo/ID_RSA",
        "repo/.git/config",
        "repo/keys/x.txt",
        "repo-old/b.rs",
    ] {
        let p = top.join(file);
        std::fs::create_dir_all(p.parent().unwrap()).unwrap();
        std::fs::write(p, "x").unwrap();
    }
    for (target, link) in [
        ("../repo-old", "repo/out"),
        (".env", "repo/plain.txt"),
        ("src/a.rs", "repo/token.pem"),
        ("repo", "also-repo"),
        ("repo/src", "into"),
    ] {
        symlink(target, top.join(link)).unwrap();
    }
    Tree {
        repo: top.join("repo"),
        top,
        _dir: dir,
    }
}

impl Tree {
    /// The absolute path of `rel` below the temporary folder, as written.
    fn at(&self, rel: &str) -> String {
        format!("{}/{rel}", self.top.display())
    }

    /// One call with the root `repo` and a working folder outside it.
    fn ask(&self, tool: &str, input: Value) -> Output {
        self.ask_from(&self.top, tool, input)
    }

    fn ask_from(&self, cwd: &Path, tool: &str, input: Value) -> Output {
        guard_in(&[&self.repo], &call(cwd, tool, input))
    }
}

fn call(cwd: &Path, tool: &str, input: Value) -> Vec<u8> {
    json!({"tool_name": tool, "tool_input": input, "cwd": cwd})
        .to_string()
        .into_bytes()
}

fn assert_goes_on(out: &Output, what: &str) {
    assert_eq!(out.status.code(), Some(0), "{what}: {out:?}");
    assert!(
        out.stdout.is_empty() && out.stderr.is_empty(),
        "{what}: {out:?}"
    );
}

/// The reason of a denial.
fn reason(out: &Output, what: &str) -> String {
    assert_eq!(out.status.code(), Some(2), "{what}: {out:?}");
    String::from_utf8_lossy(&out.stderr).into_owned()
}

#[test]
fn a_read_inside_a_root_goes_on() {
    let t = tree();
    for (tool, input) in [
        ("Read", json!({"file_path": t.at("repo/src/a.rs")})),
        ("Grep", json!({"pattern": "x", "path": t.at("repo/src")})),
        ("Glob", json!({"pattern": "**/*.rs", "path": t.at("repo")})),
        // Names that only look like secret ones.
        ("Read", json!({"file_path": t.at("repo/src/private")})),
        (
            "Read",
            json!({"file_path": t.at("repo/src/id_allocator.rs")}),
        ),
        // Another way to the root.
        ("Read", json!({"file_path": t.at("also-repo/src/a.rs")})),
    ] {
        assert_goes_on(&t.ask(tool, input.clone()), &input.to_string());
    }
    let inside = t.repo.join("src");
    for (tool, input) in [
        ("Read", json!({"file_path": "a.rs"})),
        ("Grep", json!({"pattern": "x"})),
        ("Glob", json!({"pattern": "*.rs"})),
    ] {
        assert_goes_on(&t.ask_from(&inside, tool, input.clone()), tool);
    }
}

#[test]
fn any_of_the_roots_will_do() {
    let t = tree();
    let old = t.top.join("repo-old");
    let input = call(&t.top, "Read", json!({"file_path": t.at("repo-old/b.rs")}));
    assert_goes_on(&guard_in(&[&t.repo, &old], &input), "the second root");
    let linked = t.top.join("also-repo");
    let input = call(&t.top, "Read", json!({"file_path": t.at("repo/src/a.rs")}));
    assert_goes_on(&guard_in(&[&linked], &input), "a root given by a symlink");
}

#[test]
fn a_path_outside_every_root_is_denied() {
    let t = tree();
    let root = t.repo.display().to_string();
    for path in ["repo-old/b.rs", "repo/out/b.rs", "repo/../repo-old/b.rs"] {
        let out = t.ask("Read", json!({"file_path": t.at(path)}));
        let why = reason(&out, path);
        assert!(why.contains(&root), "{path}: {why}");
    }
}

#[test]
fn a_secret_name_is_denied() {
    let t = tree();
    for (tool, input) in [
        ("Read", json!({"file_path": t.at("repo/.env")})),
        ("Read", json!({"file_path": t.at("repo/.env.local")})),
        ("Read", json!({"file_path": t.at("repo/ID_RSA")})),
        ("Read", json!({"file_path": t.at("repo/keys/x.txt")})),
        ("Read", json!({"file_path": t.at("also-repo/keys/x.txt")})),
        // A plain name that leads to a secret one, and a secret name that leads to a plain one.
        ("Read", json!({"file_path": t.at("repo/plain.txt")})),
        ("Read", json!({"file_path": t.at("repo/token.pem")})),
        ("Grep", json!({"pattern": "x", "path": t.at("repo/.git")})),
        ("Grep", json!({"pattern": "x", "path": t.at("repo/keys")})),
        ("Glob", json!({"pattern": "*", "path": t.at("repo/keys")})),
    ] {
        let why = reason(&t.ask(tool, input.clone()), &input.to_string());
        assert!(why.contains("secret"), "{input}: {why}");
    }
}

#[test]
fn a_missing_or_relative_path_is_denied() {
    let t = tree();
    let why = reason(&t.ask("Grep", json!({"pattern": "x"})), "no path");
    assert!(why.contains("absolute path"), "{why}");
    let why = reason(&t.ask("Read", json!({"file_path": "src/a.rs"})), "relative");
    assert!(why.contains("absolute path"), "{why}");
    let out = t.ask("Read", json!({"file_path": t.at("repo/none.rs")}));
    let why = reason(&out, "none.rs");
    assert!(why.contains("does not exist"), "{why}");
}

/// The tool folds `..` before it follows a symlink, expands `~`, trims a path, and `/proc` is
/// another place in its process.
#[test]
fn a_path_the_tool_may_read_another_way_is_denied() {
    let t = tree();
    let inside = t.repo.join("src");
    for path in [
        t.at("repo/src/../src/a.rs"),
        // `repo/src/a.rs` through the symlink, but `src/a.rs` beside `repo` with `..` folded.
        t.at("into/../src/a.rs"),
        "~/a.rs".to_owned(),
        format!("{} ", t.at("repo/src/a.rs")),
        format!("/proc/self/root{}", t.at("repo/src/a.rs")),
    ] {
        let out = t.ask_from(&inside, "Read", json!({"file_path": path}));
        reason(&out, &path);
    }
}

#[test]
fn an_input_the_guard_cannot_judge_is_denied() {
    let t = tree();
    let inside = t.repo.clone();
    for (tool, input) in [
        ("Read", json!({})),
        ("Read", json!({"path": t.at("repo/src/a.rs")})),
        ("Read", json!({"file_path": 7})),
        ("Grep", json!({"pattern": "x", "path": null})),
        ("Grep", json!(["x"])),
        ("Glob", json!({"path": t.at("repo")})),
        ("Glob", json!({"pattern": 7})),
    ] {
        reason(
            &t.ask_from(&inside, tool, input.clone()),
            &input.to_string(),
        );
    }
    let no_cwd = json!({"tool_name": "Grep", "tool_input": {"pattern": "x"}}).to_string();
    reason(&guard_in(&[&t.repo], no_cwd.as_bytes()), "no cwd");
    let other = t.ask("Bash", json!({"command": "ls"}));
    assert!(denied(&other), "{other:?}");
}

#[test]
fn a_glob_that_leaves_is_denied() {
    let t = tree();
    for input in [
        json!({"pattern": "/etc/*"}),
        json!({"pattern": t.at("repo/src/*")}),
        json!({"pattern": "../repo-old/*", "path": t.at("repo")}),
        json!({"pattern": "src/{a,..}/*", "path": t.at("repo")}),
    ] {
        let why = reason(&t.ask("Glob", input.clone()), &input.to_string());
        assert!(why.contains("`path`"), "{input}: {why}");
    }
    let input = json!({"pattern": "x", "path": t.at("repo"), "glob": ".env"});
    let why = reason(&t.ask("Grep", input), "Grep with a glob");
    assert!(why.contains("`glob`"), "{why}");
}

#[test]
fn with_no_root_the_guard_is_as_before() {
    for input in [
        &br#"{"tool_name":"Read","tool_input":{}}"#[..],
        br#"{"tool_name":"Grep","tool_input":{"path":"/etc","glob":".env"}}"#,
    ] {
        assert_goes_on(&guard(input), "no root");
    }
}

#[test]
fn a_broken_root_blocks() {
    let t = tree();
    let read = call(&t.top, "Read", json!({"file_path": t.at("repo/src/a.rs")}));
    let root = t.repo.as_os_str();
    let flag = OsStr::new("--read-root");
    let gone = t.top.join("gone");
    for args in [
        vec![flag],
        vec![flag, OsStr::new("repo")],
        vec![flag, OsStr::new("")],
        vec![flag, root, flag],
        vec![flag, gone.as_os_str()],
        vec![flag, root, flag, gone.as_os_str()],
        vec![root],
        vec![OsStr::new("--other"), root],
    ] {
        reason(&guard_args(&args, &read), &format!("{args:?}"));
    }
}
