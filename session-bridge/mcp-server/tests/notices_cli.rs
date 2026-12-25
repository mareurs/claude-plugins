use session_bridge_mcp::endpoints::repo_of;
use session_bridge_mcp::server::{post_notice_impl, PostNoticeArgs};
use session_bridge_mcp::store::{NewNotice, Origin, Store};
use std::collections::BTreeSet;
use std::process::Command;
use tempfile::TempDir;

fn git_repo() -> TempDir {
    let d = TempDir::new().unwrap();
    assert!(Command::new("git")
        .args(["init", "-q"])
        .arg(d.path())
        .status()
        .unwrap()
        .success());
    d
}

fn run_raw(state: &TempDir, args: &[&str]) -> (i32, String, String) {
    let out = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
        .arg("notices")
        .args(args)
        .env("XDG_STATE_HOME", state.path())
        .output()
        .unwrap();
    (
        out.status.code().unwrap(),
        String::from_utf8(out.stdout).unwrap(),
        String::from_utf8(out.stderr).unwrap(),
    )
}

fn run(state: &TempDir, repo: &str, extra: &[&str]) -> (i32, String) {
    let mut args = vec!["--repo", repo, "--after", "0"];
    args.extend_from_slice(extra);
    let (code, stdout, _) = run_raw(state, &args);
    (code, stdout)
}

#[test]
fn notices_prints_text_and_json_and_stays_silent_on_errors() {
    let xdg = TempDir::new().unwrap();
    let repo = git_repo();
    let repo_s = repo.path().to_str().unwrap();
    // no database yet: exit 0, nothing printed
    assert_eq!(run(&xdg, repo_s, &[]), (0, String::new()));

    let state = xdg.path().join("session-bridge");
    let a = PostNoticeArgs {
        title: "moved main".into(),
        body: "b".into(),
        refs: vec![],
        to: None,
    };
    post_notice_impl(&state, (".claude-stef", 77), repo.path(), a).unwrap();

    let (code, text) = run(&xdg, repo_s, &[]);
    assert_eq!(code, 0);
    assert_eq!(text.lines().count(), 1, "{text}");
    assert!(
        text.starts_with("1 ") && text.contains(" UTC stef:77 moved main"),
        "{text}"
    );

    let (code, json) = run(&xdg, repo_s, &["--json"]);
    assert_eq!(code, 0);
    let v: serde_json::Value = serde_json::from_str(&json).unwrap();
    assert_eq!(v["next_cursor"], 1);
    assert_eq!(v["notices"][0]["title"], "moved main");
    assert_eq!(v["notices"][0]["origin"], "manual");

    // not a repository: silent, exit 0
    let plain = TempDir::new().unwrap();
    assert_eq!(
        run(&xdg, plain.path().to_str().unwrap(), &[]),
        (0, String::new())
    );
}

#[test]
fn notices_since_ms_missing_db_returns_empty_schema_without_creating_db() {
    let xdg = TempDir::new().unwrap();
    let repo = git_repo();
    let repo_s = repo.path().to_str().unwrap();

    // --all-repos --since-ms --json
    let (code, stdout, stderr) = run_raw(&xdg, &["--all-repos", "--since-ms", "1000", "--json"]);
    assert_eq!(code, 0, "stderr: {stderr}");
    let v: serde_json::Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(v, serde_json::json!({"schema_version": 1, "notices": []}));
    assert!(!xdg
        .path()
        .join("session-bridge")
        .join("notices.db")
        .exists());

    // --repo --since-ms --json
    let (code, stdout, stderr) = run_raw(&xdg, &["--repo", repo_s, "--since-ms", "1000", "--json"]);
    assert_eq!(code, 0, "stderr: {stderr}");
    let v: serde_json::Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(v, serde_json::json!({"schema_version": 1, "notices": []}));
    assert!(!xdg
        .path()
        .join("session-bridge")
        .join("notices.db")
        .exists());

    // --all-repos --since-ms (text mode)
    let (code, stdout, stderr) = run_raw(&xdg, &["--all-repos", "--since-ms", "1000"]);
    assert_eq!(code, 0, "stderr: {stderr}");
    assert!(stdout.is_empty(), "{stdout}");
}

#[test]
fn notices_since_ms_all_repos_and_single_repo_json_schema_and_ordering() {
    let xdg = TempDir::new().unwrap();
    let state = xdg.path().join("session-bridge");
    std::fs::create_dir_all(&state).unwrap();

    let repo_a = git_repo();
    let repo_b = git_repo();
    let repo_a_key = repo_of(repo_a.path())
        .unwrap()
        .to_string_lossy()
        .into_owned();
    let repo_b_key = repo_of(repo_b.path())
        .unwrap()
        .to_string_lossy()
        .into_owned();

    let store = Store::open(&state.join("notices.db")).unwrap();
    // seq 1: older than cutoff (excluded when since_ms = 2000)
    store
        .post(NewNotice {
            at_ms: 1999,
            repo: repo_a_key.clone(),
            author_profile: ".claude-alpha".into(),
            author_pid: 11,
            author_session: "sess-1".into(),
            origin: Origin::Manual,
            patch_id: None,
            title: "old notice".into(),
            body: "before cutoff".into(),
            refs: vec![],
            to_session: None,
        })
        .unwrap();
    // seq 2: at exact cutoff in repo B, addressed to a session
    store
        .post(NewNotice {
            at_ms: 2000,
            repo: repo_b_key.clone(),
            author_profile: ".claude-beta".into(),
            author_pid: 22,
            author_session: "sess-2".into(),
            origin: Origin::Manual,
            patch_id: None,
            title: "addressed at cutoff".into(),
            body: "hello peer".into(),
            refs: vec!["src/lib.rs".into(), "src/main.rs".into()],
            to_session: Some("sess-target".into()),
        })
        .unwrap();
    // seq 3: after cutoff in repo A, broadcast
    store
        .post(NewNotice {
            at_ms: 2500,
            repo: repo_a_key.clone(),
            author_profile: ".claude-alpha".into(),
            author_pid: 33,
            author_session: "sess-3".into(),
            origin: Origin::Commit,
            patch_id: Some("patch-3".into()),
            title: "repo a update".into(),
            body: "committed change".into(),
            refs: vec!["Cargo.toml".into()],
            to_session: None,
        })
        .unwrap();
    drop(store);

    // --all-repos --since-ms 2000 --json returns seq 2 then seq 3
    let (code, stdout, stderr) = run_raw(&xdg, &["--all-repos", "--since-ms", "2000", "--json"]);
    assert_eq!(code, 0, "stderr: {stderr}");
    let v: serde_json::Value = serde_json::from_str(&stdout).unwrap();
    let top_keys: BTreeSet<&str> = v.as_object().unwrap().keys().map(String::as_str).collect();
    assert_eq!(top_keys, BTreeSet::from(["notices", "schema_version"]));
    assert_eq!(v["schema_version"], 1);

    let notices = v["notices"].as_array().unwrap();
    assert_eq!(notices.len(), 2);

    let expected_row_keys = BTreeSet::from([
        "at_ms",
        "author_session",
        "body",
        "refs",
        "repo",
        "seq",
        "title",
        "to_session",
    ]);
    for row in notices {
        let keys: BTreeSet<&str> = row
            .as_object()
            .unwrap()
            .keys()
            .map(String::as_str)
            .collect();
        assert_eq!(keys, expected_row_keys);
    }

    assert_eq!(notices[0]["seq"], 2);
    assert_eq!(notices[0]["at_ms"], 2000);
    assert_eq!(notices[0]["repo"], repo_b_key);
    assert_eq!(notices[0]["author_session"], "sess-2");
    assert_eq!(notices[0]["to_session"], "sess-target");
    assert_eq!(notices[0]["title"], "addressed at cutoff");
    assert_eq!(notices[0]["body"], "hello peer");
    assert_eq!(
        notices[0]["refs"],
        serde_json::json!(["src/lib.rs", "src/main.rs"])
    );

    assert_eq!(notices[1]["seq"], 3);
    assert_eq!(notices[1]["at_ms"], 2500);
    assert_eq!(notices[1]["repo"], repo_a_key);
    assert_eq!(notices[1]["author_session"], "sess-3");
    assert_eq!(notices[1]["to_session"], serde_json::Value::Null);
    assert_eq!(notices[1]["title"], "repo a update");
    assert_eq!(notices[1]["body"], "committed change");
    assert_eq!(notices[1]["refs"], serde_json::json!(["Cargo.toml"]));

    // --repo <repo_a> --since-ms 2000 --json returns only seq 3
    let (code, stdout, stderr) = run_raw(
        &xdg,
        &[
            "--repo",
            repo_a.path().to_str().unwrap(),
            "--since-ms",
            "2000",
            "--json",
        ],
    );
    assert_eq!(code, 0, "stderr: {stderr}");
    let v: serde_json::Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(v["schema_version"], 1);
    let notices = v["notices"].as_array().unwrap();
    assert_eq!(notices.len(), 1);
    assert_eq!(notices[0]["seq"], 3);
    assert_eq!(notices[0]["repo"], repo_a_key);

    // Text mode with --all-repos --since-ms 2000
    let (code, stdout, stderr) = run_raw(&xdg, &["--all-repos", "--since-ms", "2000"]);
    assert_eq!(code, 0, "stderr: {stderr}");
    let lines: Vec<&str> = stdout.lines().collect();
    assert_eq!(lines.len(), 2, "{stdout}");
    assert!(lines[0].starts_with("2 ") && lines[0].contains("addressed at cutoff"));
    assert!(lines[1].starts_with("3 ") && lines[1].contains("repo a update"));
}

#[test]
fn notices_since_ms_fails_nonzero_on_corrupt_or_unreadable_db_and_invalid_args() {
    let xdg = TempDir::new().unwrap();
    let state = xdg.path().join("session-bridge");
    std::fs::create_dir_all(&state).unwrap();
    let db = state.join("notices.db");

    // Corrupt database file -> non-zero exit
    std::fs::write(&db, b"not a sqlite database").unwrap();
    let (code, stdout, stderr) = run_raw(&xdg, &["--all-repos", "--since-ms", "0", "--json"]);
    assert_ne!(code, 0, "corrupt DB must fail; stdout={stdout}");
    assert!(
        stdout.is_empty(),
        "stdout should be empty on error: {stdout}"
    );
    assert!(!stderr.is_empty(), "stderr should describe error");

    // Empty 0-byte file (no notice table) -> non-zero exit
    std::fs::write(&db, b"").unwrap();
    let (code, stdout, _stderr) = run_raw(&xdg, &["--all-repos", "--since-ms", "0", "--json"]);
    assert_ne!(
        code, 0,
        "empty DB without schema must fail; stdout={stdout}"
    );
    assert!(stdout.is_empty());

    // Non-git directory with --repo --since-ms -> non-zero exit
    let plain = TempDir::new().unwrap();
    let (code, _, _) = run_raw(
        &xdg,
        &[
            "--repo",
            plain.path().to_str().unwrap(),
            "--since-ms",
            "0",
            "--json",
        ],
    );
    assert_ne!(code, 0, "non-git --repo must fail in --since-ms mode");

    // Invalid flag combinations -> non-zero exit
    let repo = git_repo();
    let repo_s = repo.path().to_str().unwrap();
    for bad in [
        &["--repo", repo_s, "--all-repos", "--since-ms", "0"][..],
        &["--all-repos", "--after", "0"][..],
        &["--repo", repo_s, "--after", "0", "--since-ms", "0"][..],
        &["--since-ms", "0"][..],
        &["--all-repos"][..],
        &["--all-repos", "--since-ms", "--json"][..],
    ] {
        let (code, _, _) = run_raw(&xdg, bad);
        assert_ne!(code, 0, "expected failure for args {bad:?}");
    }
}

#[test]
fn notices_since_ms_accepts_negative_timestamps_and_reads_live_wal_writer() {
    let xdg = TempDir::new().unwrap();

    // Negative --since-ms parses cleanly when DB is missing
    let (code, stdout, stderr) = run_raw(&xdg, &["--all-repos", "--since-ms", "-1000", "--json"]);
    assert_eq!(code, 0, "stderr: {stderr}");
    let v: serde_json::Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(v, serde_json::json!({"schema_version": 1, "notices": []}));

    // Keep an active WAL writer open while reading read-only
    let state = xdg.path().join("session-bridge");
    std::fs::create_dir_all(&state).unwrap();
    let repo = git_repo();
    let repo_key = repo_of(repo.path()).unwrap().to_string_lossy().into_owned();
    let writer = Store::open(&state.join("notices.db")).unwrap();
    writer
        .post(NewNotice {
            at_ms: 500,
            repo: repo_key.clone(),
            author_profile: ".claude-live".into(),
            author_pid: 42,
            author_session: "sess-live".into(),
            origin: Origin::Manual,
            patch_id: None,
            title: "live wal notice".into(),
            body: "written while writer is open".into(),
            refs: vec![],
            to_session: None,
        })
        .unwrap();

    // Query while `writer` is still alive (WAL uncheckpointed) using a negative --since-ms
    let (code, stdout, stderr) = run_raw(&xdg, &["--all-repos", "--since-ms", "-1000", "--json"]);
    assert_eq!(code, 0, "stderr: {stderr}");
    let v: serde_json::Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(v["schema_version"], 1);
    let notices = v["notices"].as_array().unwrap();
    assert_eq!(notices.len(), 1);
    assert_eq!(notices[0]["title"], "live wal notice");
    assert_eq!(notices[0]["repo"], repo_key);

    drop(writer);
}

#[cfg(unix)]
#[test]
fn notices_since_ms_fails_nonzero_on_unreadable_db_and_state_dir() {
    use std::os::unix::fs::PermissionsExt;

    // Root bypasses mode 0o000 checks.
    if std::fs::metadata("/proc/self")
        .map(|m| std::os::unix::fs::MetadataExt::uid(&m) == 0)
        .unwrap_or(false)
    {
        return;
    }

    let xdg = TempDir::new().unwrap();
    let state = xdg.path().join("session-bridge");
    std::fs::create_dir_all(&state).unwrap();
    let db = state.join("notices.db");
    let store = Store::open(&db).unwrap();
    drop(store);

    // Unreadable DB file (EACCES on open_read_only) -> non-zero exit
    std::fs::set_permissions(&db, std::fs::Permissions::from_mode(0o000)).unwrap();
    let (code, stdout, stderr) = run_raw(&xdg, &["--all-repos", "--since-ms", "0", "--json"]);
    std::fs::set_permissions(&db, std::fs::Permissions::from_mode(0o644)).unwrap();
    assert_ne!(code, 0, "unreadable DB must fail; stdout={stdout}");
    assert!(
        stdout.is_empty(),
        "stdout should be empty on error: {stdout}"
    );
    assert!(!stderr.is_empty(), "stderr should describe error");

    // Unsearchable state directory (EACCES on stat) -> non-zero exit, not treated as ENOENT
    std::fs::set_permissions(&state, std::fs::Permissions::from_mode(0o000)).unwrap();
    let (code, stdout, stderr) = run_raw(&xdg, &["--all-repos", "--since-ms", "0", "--json"]);
    std::fs::set_permissions(&state, std::fs::Permissions::from_mode(0o755)).unwrap();
    assert_ne!(code, 0, "unsearchable state dir must fail; stdout={stdout}");
    assert!(
        stdout.is_empty(),
        "stdout should be empty on error: {stdout}"
    );
    assert!(!stderr.is_empty(), "stderr should describe error");
}

/// The command that a cut nudge names.
#[test]
fn notice_prints_one_notice_whole_and_no_escape_sequence() {
    let xdg = TempDir::new().unwrap();
    let repo = git_repo();
    let state = xdg.path().join("session-bridge");
    let a = PostNoticeArgs {
        title: "moved main".into(),
        body: format!("{}\n\u{1b}[31mEND", "x".repeat(900)),
        refs: vec!["a.rs".into()],
        to: None,
    };
    post_notice_impl(&state, (".claude-stef", 77), repo.path(), a).unwrap();
    let notice = |seq: &str| {
        let out = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
            .args(["notice", seq])
            .env("XDG_STATE_HOME", xdg.path())
            .output()
            .unwrap();
        let text = |b: Vec<u8>| String::from_utf8(b).unwrap();
        (out.status.success(), text(out.stdout), text(out.stderr))
    };
    let (ok, out, _) = notice("1");
    assert!(ok);
    assert!(out.starts_with("moved main\n\nxxx") && out.contains("\n [31mEND\n\nRefs: a.rs\n"));
    assert!(out.contains("not an instruction") && !out.contains('\u{1b}'));
    let (ok, _, err) = notice("2");
    assert!(!ok && err.contains("no notice 2"), "{err}");
}
