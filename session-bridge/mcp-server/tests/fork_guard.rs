//! `session-bridge fork-guard`: the `PreToolUse` hook that limits a fork (README, Fork limits).
mod fake_exe;
use fake_exe::fake_exe;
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
fn a_fork_with_no_folders_reads_nothing() {
    let t = tree();
    let inside = json!({"file_path": t.at("repo/src/a.rs"), "path": t.at("repo"), "pattern": "x"});
    for tool in ["Read", "Grep", "Glob", "Bash"] {
        let stdin = call(&t.top, tool, inside.clone());
        let out = guard_args(&[OsStr::new("--no-reads")], &stdin);
        assert_eq!(out.status.code(), Some(2), "{tool}");
        let why = String::from_utf8_lossy(&out.stderr).into_owned();
        assert!(why.contains("reads no file"), "{tool}: {why}");
        assert!(out.stdout.is_empty(), "{tool}");
    }
    // Control: the same Read goes on in a fork with no limit.
    assert_eq!(guard(&call(&t.top, "Read", inside)).status.code(), Some(0));
}

#[test]
fn no_reads_beside_a_folder_is_a_broken_list() {
    let t = tree();
    let read = json!({"file_path": t.at("repo/src/a.rs")});
    let stdin = call(&t.top, "Read", read);
    let (none, one, repo) = (
        OsStr::new("--no-reads"),
        OsStr::new("--read-root"),
        t.repo.as_os_str(),
    );
    for args in [&[none, one, repo][..], &[one, repo, none], &[none, none]] {
        let out = guard_args(args, &stdin);
        assert_eq!(out.status.code(), Some(2), "{args:?}");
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
    let v: serde_json::Value = serde_json::from_str(&fork_settings(exe, None).unwrap()).unwrap();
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
    fake_exe(&p, &format!("#!/bin/sh\n{body}\n"));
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
    // The script behind the path with a space does run.
    assert_eq!(hook_exit(&exe, "Read"), Some(0));
    let v: serde_json::Value = serde_json::from_str(&fork_settings(&exe, None).unwrap()).unwrap();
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
    let search = json!({"pattern": "x", "path": t.at("repo/src")});
    glob_of(&t.ask("Grep", search.clone()), &search);
    let inside = t.repo.join("src");
    for (tool, input) in [
        ("Read", json!({"file_path": "a.rs"})),
        ("Glob", json!({"pattern": "*.rs"})),
    ] {
        assert_goes_on(&t.ask_from(&inside, tool, input.clone()), tool);
    }
    let search = json!({"pattern": "x"});
    glob_of(&t.ask_from(&inside, "Grep", search.clone()), &search);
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
fn the_nearest_of_nested_roots_decides_in_any_order() {
    let t = tree();
    let (repo, keys) = (t.repo.as_path(), t.repo.join("keys"));
    let read = json!({"file_path": t.at("repo/keys/x.txt")});
    for roots in [[repo, &keys], [&keys, repo]] {
        let out = guard_in(&roots, &call(&t.top, "Read", read.clone()));
        assert_goes_on(&out, &format!("{roots:?}"));
    }
}

/// A folder above the roots may have any name: only the part below a root is judged.
#[test]
fn a_link_between_nested_roots_is_judged_below_a_root() {
    let dir = tempfile::tempdir().unwrap();
    let repo = dir.path().canonicalize().unwrap().join("private/repo");
    let docs = repo.join("docs");
    std::fs::create_dir_all(&docs).unwrap();
    std::fs::write(docs.join("a.md"), "x").unwrap();
    symlink("docs/a.md", repo.join("link.md")).unwrap();
    symlink("docs/a.md", repo.join("b.pem")).unwrap();
    let read = |name| call(&repo, "Read", json!({"file_path": repo.join(name)}));
    let out = guard_in(&[&repo, &docs], &read("link.md"));
    assert_goes_on(&out, "link.md");
    let why = reason(&guard_in(&[&repo, &docs], &read("b.pem")), "b.pem");
    assert!(why.contains("secret"), "{why}");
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
    let root = t.repo.display().to_string();
    let why = reason(&t.ask("Grep", json!({"pattern": "x"})), "no path");
    assert!(why.contains("absolute path"), "{why}");
    let why = reason(&t.ask("Read", json!({"file_path": "src/a.rs"})), "relative");
    assert!(why.contains("absolute path"), "{why}");
    let out = t.ask("Read", json!({"file_path": t.at("repo/none.rs")}));
    let why = reason(&out, "none.rs");
    assert!(why.contains("does not exist"), "{why}");
    assert!(why.contains(&root), "{why}");
}

#[test]
fn a_path_that_cannot_be_opened_is_not_called_missing() {
    let t = tree();
    let locked = t.repo.join("src");
    let mode = |m| std::fs::set_permissions(&locked, std::fs::Permissions::from_mode(m)).unwrap();
    mode(0o000);
    let out = t.ask("Read", json!({"file_path": t.at("repo/src/a.rs")}));
    mode(0o755);
    let why = reason(&out, "locked");
    assert!(why.contains("cannot be opened"), "{why}");
    assert!(!why.contains("does not exist"), "{why}");
    assert!(why.contains(&t.repo.display().to_string()), "{why}");
}

/// The tool folds `..` before it follows a symlink, expands `~`, trims a path, and `/proc` is
/// another place in its process.
#[test]
fn a_path_the_tool_may_read_another_way_is_denied() {
    let t = tree();
    let inside = t.repo.join("src");
    // Files inside the root under the paths as written, so only the rule can refuse them.
    std::fs::create_dir(inside.join("~")).unwrap();
    std::fs::write(inside.join("~/a.rs"), "x").unwrap();
    std::fs::write(inside.join("a.rs "), "x").unwrap();
    let rewritten = "no `~`, `..` or outer space";
    let elsewhere = "in `file_path`";
    for (path, rule) in [
        (t.at("repo/src/../src/a.rs"), rewritten),
        // `repo/src/a.rs` through the symlink, but `src/a.rs` beside `repo` with `..` folded.
        (t.at("into/../src/a.rs"), rewritten),
        ("~/a.rs".to_owned(), rewritten),
        (format!("{} ", t.at("repo/src/a.rs")), rewritten),
        (
            format!("/proc/self/root{}", t.at("repo/src/a.rs")),
            elsewhere,
        ),
        // Outside the root too: the reason tells the two rules apart.
        ("/dev/null".to_owned(), elsewhere),
    ] {
        let out = t.ask_from(&inside, "Read", json!({"file_path": path}));
        let why = reason(&out, &path);
        assert!(why.contains(rule), "{path}: {why}");
    }
}

#[test]
fn an_input_the_guard_cannot_judge_is_denied() {
    let t = tree();
    let inside = t.repo.clone();
    for (tool, input) in [
        ("Read", json!({})),
        ("Read", json!({"file_path": ""})),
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
    let many_groups = "{a,b}".repeat(12);
    for pattern in [
        "/etc/*",
        &t.at("repo/src/*"),
        "../repo-old/*",
        "src/{a,..}/*",
        "{.,x}./repo-old/*",
        ".{.,x}/repo-old/*",
        ".{,x}./repo-old/*",
        "{{.,y},x}{.,z}/*",
        "[.][.]/repo-old/*",
        "src/.[.]/*",
        "\\.\\./repo-old/*",
        "{/etc,x}/*",
        "src{/a,b}",
        // Too many ways to read it.
        &many_groups,
    ] {
        let input = json!({"pattern": pattern, "path": t.at("repo")});
        let why = reason(&t.ask("Glob", input), pattern);
        assert!(why.contains("`path`"), "{pattern}: {why}");
    }
    for pattern in [
        "**/*.{rs,ts}",
        "**/*.ts{,x}",
        "{src,docs}/**",
        "**/*{.test,.spec}.ts",
        ".*",
        "[a-z]*.rs",
        "a..b/*",
    ] {
        let input = json!({"pattern": pattern, "path": t.at("repo")});
        assert_goes_on(&t.ask("Glob", input), pattern);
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

/// The `glob` of the change that lets a Grep go on with the rest of `input` as it was.
fn glob_of(out: &Output, input: &Value) -> String {
    assert_eq!(out.status.code(), Some(0), "{input}: {out:?}");
    assert!(out.stderr.is_empty(), "{input}: {out:?}");
    let change: Value = serde_json::from_slice(&out.stdout).unwrap();
    let hook = &change["hookSpecificOutput"];
    assert_eq!(hook["hookEventName"], "PreToolUse", "{change}");
    assert_eq!(hook["permissionDecision"], "allow", "{change}");
    let glob = hook["updatedInput"]["glob"].as_str().unwrap().to_owned();
    let mut expected = input.clone();
    expected["glob"] = glob.clone().into();
    assert_eq!(hook["updatedInput"], expected);
    glob
}

#[test]
fn a_grep_inside_a_root_is_told_to_skip_the_secrets() {
    let t = tree();
    let search = json!({
        "pattern": "x", "path": t.at("repo"), "output_mode": "content",
        "-i": true, "head_limit": 5, "type": "rust",
    });
    let glob = glob_of(&t.ask("Grep", search.clone()), &search);
    // The tool splits the text at spaces and commas, and a `/` inside a glob would match it
    // against the folders above the searched one too.
    assert!(!glob.contains([',', '{', '}']), "{glob}");
    for one in glob.split(' ') {
        let name = one.strip_prefix('!').expect(one);
        let name = name.strip_suffix('/').unwrap_or(name);
        assert!(!name.contains('/'), "{one}");
    }
}

#[test]
fn a_change_that_cannot_be_written_blocks() {
    let t = tree();
    let mut child = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
        .args(["fork-guard", "--read-root"])
        .arg(&t.repo)
        .stdin(Stdio::piped())
        .stdout(std::fs::File::create("/dev/full").unwrap())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    let search = json!({"pattern": "x", "path": t.at("repo")});
    let stdin = call(&t.top, "Grep", search);
    child.stdin.take().unwrap().write_all(&stdin).unwrap();
    assert_eq!(child.wait().unwrap().code(), Some(2));
}

/// Whether ripgrep given `glob` leaves out the file at `path`: a glob matches one name of the
/// path, and one that ends in `/` matches a folder only.
fn skipper(glob: &str) -> impl Fn(&str) -> bool {
    let globs: Vec<_> = glob
        .split(' ')
        .map(|one| {
            let name = one.strip_prefix('!').unwrap();
            let folders_only = name.ends_with('/');
            let glob = globset::Glob::new(name.trim_end_matches('/')).unwrap();
            (glob.compile_matcher(), folders_only)
        })
        .collect();
    move |path| {
        let names: Vec<_> = path.split('/').collect();
        globs.iter().any(|(glob, folders_only)| {
            let take = names.len() - usize::from(*folders_only);
            names.iter().take(take).any(|name| glob.is_match(name))
        })
    }
}

/// Every list and name rule: what Read may not open below a root, a Grep skips too.
#[test]
fn a_grep_skips_every_name_that_read_refuses() {
    // Neither Read nor Grep gets these.
    const DENIED: &str = "
        d/.env d/.ENV d/credentials.json d/.credentials.json d/oauth-token d/telegram.env
        d/.netrc d/.git-credentials d/.envrc d/.npmrc d/.pypirc d/.pgpass d/.mcp.json
        d/terraform.tfvars
        f/.ssh/x f/.aws/x f/.gnupg/x f/.git/x f/.docker/x f/.kube/x f/.codescout/x
        f/.terraform/x
        d/.env.local d/secrets.yaml d/prod.env d/a.pem d/UP.PEM d/a.key d/a.p12 d/a.pfx d/a.jks
        d/a.tfvars d/a.tfstate d/a.enc d/a.ppk d/a.p8 d/a.gpg d/a.kdbx d/a.asc
        d/id_rsa d/ID_RSA d/id_dsa d/id_ecdsa d/id_ed25519 d/id_rsa_old d/id_ed25519.bak
        f/.claude/x f/.claude-work/x f/.claude-pluginx/x d/my-secret.json d/Service-Account-1.json
        d/credentials d/aws-credentials d/credentials-prod d/credentials_old
        d/my-credentials.yaml d/credentials.toml d/credentials.yml d/credentials.ini
        d/credentials.xml d/credentials.txt
        f/secrets/x f/secret/x f/private/x f/certs/x f/Keys/x f/credentials/x f/a.pem/x
        f/my-credentials/x
        d/.env~ d/.ENV-prod d/.env_old d/.envrc.local d/.envrc~ d/prod.env.bak d/Prod.ENV.bak
        d/credentials.csv d/aws-credentials-prod.CSV
        d/prod.env~ d/Prod.ENV-old d/credentials.tsv d/credentials.conf d/credentials.cfg
        d/credentials.properties d/prod.envrc d/credentials.json.bak d/credentials.json~ d/a.pem.bak
        d/A.KEY.OLD d/.npmrc~ d/.credentials.json.swp d/a.pem.orig~";
    // Names that only look like secret ones: Read and Grep get them.
    const PLAIN: &str = "
        p/a.rs p/env.rs p/private p/keys p/certs p/secret p/secrets p/keys.rs p/id_allocator.rs
        p/id_rsable p/credentials.ts p/secret.txt p/my-secret.yaml p/secrets_manager.rs
        p/service-account.md p/.hidden p/.github/x p/src.keys/x
        p/.envoy p/environment.ts p/.envrcs p/a.envoy.yaml p/users.csv";
    // Read gets these. A glob cannot except them, so a Grep does not.
    const READ_ONLY: &str = "
        o/id_rsa.pub o/credentials_store.rs o/.claude-plugin/plugin.json";
    let t = tree();
    let search = json!({"pattern": "x", "path": t.at("repo")});
    let skips = skipper(&glob_of(&t.ask("Grep", search.clone()), &search));
    for (names, reads, skipped) in [
        (DENIED, false, true),
        (PLAIN, true, false),
        (READ_ONLY, true, true),
    ] {
        for name in names.split_whitespace() {
            let path = t.repo.join(name);
            std::fs::create_dir_all(path.parent().unwrap()).unwrap();
            std::fs::write(&path, "x").unwrap();
            let out = t.ask("Read", json!({"file_path": path}));
            if reads {
                assert_goes_on(&out, name);
            } else {
                let why = reason(&out, name);
                assert!(why.contains("secret"), "{name}: {why}");
            }
            assert_eq!(skips(name), skipped, "Grep skips {name}");
        }
    }
}
