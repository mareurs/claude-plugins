use session_bridge_mcp::{
    agy::{discover_agy, AgyEndpoint},
    endpoints::Roots,
    sessions::{resolve_session, Session},
};
use std::os::unix::fs::symlink;
use std::{fs, path::PathBuf};
use tempfile::TempDir;

const A: &str = "932ac8e9-8d09-4045-a04b-882f544e2e6a";
const B: &str = "6d305567-4ec7-498f-b70a-d37c0ee463f6";

struct Fx {
    dir: TempDir,
}
impl Fx {
    fn new() -> Self {
        let s = Self {
            dir: tempfile::tempdir().unwrap(),
        };
        fs::create_dir(s.p("proc")).unwrap();
        fs::create_dir(s.p("socks")).unwrap();
        fs::create_dir_all(s.p("data/presence")).unwrap();
        fs::create_dir_all(s.p("work/repo")).unwrap();
        s
    }
    fn p(&self, p: &str) -> PathBuf {
        self.dir.path().join(p)
    }
    fn roots(&self) -> Roots {
        Roots {
            proc_root: self.p("proc"),
            socks: self.p("socks"),
        }
    }
    /// A process with `argv`, `env` and a cwd of `work/repo`.
    fn process(&self, pid: u32, argv: &[&str], env: &str) -> PathBuf {
        let p = self.p(&format!("proc/{pid}"));
        fs::create_dir_all(p.join("fd")).unwrap();
        let mut cmdline = argv.join("\0");
        cmdline.push('\0');
        fs::write(p.join("cmdline"), cmdline).unwrap();
        fs::write(p.join("environ"), env).unwrap();
        let mut fields = vec!["0"; 22];
        fields[0] = "S";
        fields[1] = "1";
        fields[19] = "77";
        fs::write(p.join("stat"), format!("{pid} (agy) {}", fields.join(" "))).unwrap();
        symlink(self.p("work/repo"), p.join("cwd")).unwrap();
        p
    }
    /// Open `<data>/presence/<name>` as fd `fd` of `pid`.
    fn lock(&self, pid: u32, name: &str, fd: u32) {
        let path = self.p(&format!("data/presence/{name}"));
        fs::write(&path, "").unwrap();
        symlink(&path, self.p(&format!("proc/{pid}/fd/{fd}"))).unwrap();
    }
}

#[test]
fn a_live_conversation_is_found_through_the_presence_lock_its_process_holds() {
    let fx = Fx::new();
    fx.process(4242, &["agy", &format!("--conversation={A}")], "HOME=/h\0");
    fx.lock(4242, &format!("{A}.lock"), 7);
    let found = discover_agy(&fx.roots());
    assert_eq!(
        found,
        vec![AgyEndpoint {
            data_dir: fx.p("data"),
            pid: 4242,
            session_id: A.into(),
            cwd: fx.p("work/repo"),
            generation: Some("77".into()),
        }]
    );
    assert_eq!(
        found[0].key(),
        format!("agy:{}:{A}", fx.p("data").display())
    );
}

/// A new session has no `--conversation` argument; the lock alone names it. After `agy update`
/// a running process can keep its old binary name, `agy.<n>.old`.
#[test]
fn a_session_without_a_conversation_argument_and_a_renamed_binary_are_found() {
    let fx = Fx::new();
    fx.process(10, &["/home/u/.local/bin/agy", "-p", "hello"], "");
    fx.lock(10, &format!("{A}.lock"), 3);
    fx.process(11, &["/home/u/.local/bin/agy.1796483042061179366.old"], "");
    fx.lock(11, &format!("{B}.lock"), 3);
    let ids: Vec<_> = discover_agy(&fx.roots())
        .into_iter()
        .map(|e| (e.pid, e.session_id))
        .collect();
    assert_eq!(ids, vec![(11, B.to_string()), (10, A.to_string())]);
}

#[test]
fn a_process_that_is_not_agy_a_bridge_child_and_a_foreign_lock_are_not_sessions() {
    let fx = Fx::new();
    // Not agy, although it holds a presence lock (a backup tool, an editor).
    fx.process(20, &["python3", "agy"], "");
    fx.lock(20, &format!("{A}.lock"), 3);
    // The bridge's own agy child.
    fx.process(21, &["agy", "acp"], "SESSION_BRIDGE_CHILD=1\0");
    fx.lock(21, &format!("{B}.lock"), 3);
    // agy, but its locks are not conversation locks.
    fx.process(22, &["agy"], "");
    fx.lock(22, "not-an-id.lock", 3);
    fs::write(fx.p("data/other.lock"), "").unwrap();
    symlink(fx.p("data/other.lock"), fx.p("proc/22/fd/4")).unwrap();
    fx.lock(22, A, 5); // no `.lock` suffix
                       // A binary whose name only starts with `agy`.
    fx.process(23, &["/usr/bin/agyfoo"], "");
    symlink(
        fx.p(&format!("data/presence/{A}.lock")),
        fx.p("proc/23/fd/3"),
    )
    .unwrap();
    assert_eq!(discover_agy(&fx.roots()), vec![]);
}

/// JSON consumers require a string `cwd` on every row, so a process whose
/// cwd cannot be read is left out rather than listed without one.
#[test]
fn a_process_whose_cwd_cannot_be_read_is_left_out() {
    let fx = Fx::new();
    let p = fx.process(30, &["agy"], "");
    fx.lock(30, &format!("{A}.lock"), 3);
    fs::remove_file(p.join("cwd")).unwrap();
    assert_eq!(discover_agy(&fx.roots()), vec![]);
}

#[test]
fn one_process_holding_two_conversation_locks_lists_each_once() {
    let fx = Fx::new();
    fx.process(40, &["agy"], "");
    fx.lock(40, &format!("{A}.lock"), 3);
    fx.lock(40, &format!("{B}.lock"), 4);
    symlink(
        fx.p(&format!("data/presence/{A}.lock")),
        fx.p("proc/40/fd/5"),
    )
    .unwrap();
    let ids: Vec<_> = discover_agy(&fx.roots())
        .into_iter()
        .map(|e| e.session_id)
        .collect();
    assert_eq!(ids, vec![B.to_string(), A.to_string()]);
}

#[test]
fn a_target_names_an_agy_session_by_key_id_or_prefix_and_a_foreign_data_dir_does_not() {
    let e = AgyEndpoint {
        data_dir: PathBuf::from("/h/.gemini/antigravity-cli"),
        pid: 1,
        session_id: A.into(),
        cwd: PathBuf::from("/w"),
        generation: None,
    };
    assert_eq!(e.match_rank(&e.key()), Some(0));
    assert_eq!(e.match_rank(A), Some(0));
    assert_eq!(e.match_rank("932a"), Some(1));
    assert_eq!(e.match_rank("932"), None);
    assert_eq!(
        e.match_rank(&format!("agy:/h/.gemini/antigravity-cli:{A}")),
        Some(0)
    );
    assert_eq!(e.match_rank(&format!("agy:/elsewhere:{A}")), None);
    // Like Codex: the id alone, or the data dir's folder name, after `agy:`.
    assert_eq!(e.match_rank(&format!("agy:{A}")), Some(0));
    assert_eq!(e.match_rank("agy:932a"), Some(1));
    assert_eq!(e.match_rank(&format!("agy:antigravity-cli:{A}")), Some(0));
    assert_eq!(e.match_rank(&format!("agy:other-cli:{A}")), None);
    assert_eq!(e.match_rank(&format!("codex:/h/.codex:{A}")), None);
}

#[test]
fn an_agy_session_resolves_and_renders_as_harness_agy() {
    let e = AgyEndpoint {
        data_dir: PathBuf::from("/h/.gemini/antigravity-cli"),
        pid: 9,
        session_id: A.into(),
        cwd: PathBuf::from("/w"),
        generation: None,
    };
    let sessions = vec![Session::Agy(e.clone())];
    let hit = resolve_session(&sessions, "932ac8e9", None).unwrap();
    assert_eq!(hit.key(), e.key());
    assert_eq!(hit.cwd(), Some(PathBuf::from("/w").as_path()));
    let line = hit.render(false);
    assert!(line.contains(" harness=agy "), "{line}");
    assert!(line.contains(&format!(" session={A} ")), "{line}");
    // The key names the data directory, and `sessions --json` has the process.
    assert!(
        !line.contains("pid=") && !line.contains("data_dir="),
        "{line}"
    );
}

/// A process tree `30 -> 31 -> 32` (32 is the bridge's MCP server). Pid 30 runs `top`; pid 31
/// runs `mid`. When `top` is `claude`, 30 is a registered Claude session with id `C`.
struct Tree {
    d: TempDir,
    roots: Roots,
}
const C: &str = "33333333-3333-7333-8333-333333333333";
const X: &str = "44444444-4444-7444-8444-444444444444";
impl Tree {
    fn new(top: &str, mid: &str) -> Self {
        let d = tempfile::tempdir().unwrap();
        let home = d.path().join(".claude");
        let proc = d.path().join("proc");
        fs::create_dir_all(home.join("sessions")).unwrap();
        for (pid, ppid, argv0) in [
            ("30", "1", top),
            ("31", "30", mid),
            ("32", "31", "session-bridge"),
        ] {
            fs::create_dir_all(proc.join(pid)).unwrap();
            fs::write(proc.join(pid).join("cmdline"), format!("{argv0}\0")).unwrap();
            fs::write(proc.join(pid).join("status"), format!("PPid:\t{ppid}\n")).unwrap();
        }
        fs::write(
            proc.join("30/environ"),
            format!("CLAUDE_CONFIG_DIR={}\0", home.display()),
        )
        .unwrap();
        symlink(d.path(), proc.join("30/cwd")).unwrap();
        fs::write(
            home.join("sessions/30.json"),
            serde_json::json!({"pid":30,"sessionId":C,"cwd":d.path()}).to_string(),
        )
        .unwrap();
        let roots = Roots {
            proc_root: proc,
            socks: d.path().join("socks"),
        };
        Self { d, roots }
    }
    /// The caller seen from pid 32, with no request metadata.
    fn caller(&self, sessions: &[Session], env: &dyn Fn(&str) -> Option<String>) -> Option<String> {
        session_bridge_mcp::sessions::caller_session(
            sessions,
            &self.roots,
            32,
            &serde_json::json!({}),
            env,
        )
        .unwrap()
        .map(|s| s.session_id().to_string())
    }
}

/// agy started from a Claude Code terminal (claude 30 -> agy 31 -> agy's MCP server 32). The
/// call is agy's, not the outer Claude session's. The agy process is known by its binary, so
/// an agy process without a listed conversation stops the walk too.
#[test]
fn an_agy_host_between_the_caller_and_claude_keeps_the_call_from_claude() {
    let none = |_: &str| None;
    let control = Tree::new("claude", "bash");
    let sessions: Vec<Session> = session_bridge_mcp::endpoints::discover(&control.roots)
        .into_iter()
        .map(Session::Claude)
        .collect();
    assert_eq!(
        control.caller(&sessions, &none).as_deref(),
        Some(C),
        "control"
    );
    let t = Tree::new("claude", "agy");
    let sessions: Vec<Session> = session_bridge_mcp::endpoints::discover(&t.roots)
        .into_iter()
        .map(Session::Claude)
        .collect();
    assert_eq!(t.caller(&sessions, &none), None);
}

/// agy started from a Codex terminal inherits `CODEX_THREAD_ID`; that thread must not speak
/// for agy. No Claude process is an ancestor here.
#[test]
fn an_agy_host_keeps_an_inherited_codex_thread_id_from_owning_the_call() {
    let codex = |t: &Tree| {
        Session::Codex(session_bridge_mcp::codex::CodexEndpoint {
            config_dir: t.d.path().join(".codex"),
            pid: 7,
            session_id: X.into(),
            transcript_path: t.d.path().join("rollout.jsonl"),
            cwd: Some(t.d.path().into()),
            name: None,
            generation: None,
        })
    };
    let control = Tree::new("bash", "bash");
    let home = control.d.path().join(".codex");
    fs::create_dir_all(&home).unwrap();
    let env = |k: &str| match k {
        "CODEX_THREAD_ID" => Some(X.to_string()),
        "CODEX_HOME" => Some(home.display().to_string()),
        _ => None,
    };
    assert_eq!(
        control.caller(&[codex(&control)], &env).as_deref(),
        Some(X),
        "control"
    );
    let t = Tree::new("bash", "agy");
    let home = t.d.path().join(".codex");
    fs::create_dir_all(&home).unwrap();
    let env = |k: &str| match k {
        "CODEX_THREAD_ID" => Some(X.to_string()),
        "CODEX_HOME" => Some(home.display().to_string()),
        _ => None,
    };
    assert_eq!(t.caller(&[codex(&t)], &env), None);
}

/// Two agy processes holding one conversation's lock give one row (the lower pid), so no two
/// rows share a key.
#[test]
fn two_processes_holding_one_conversation_lock_list_it_once() {
    let fx = Fx::new();
    fx.process(51, &["agy"], "");
    fx.lock(51, &format!("{A}.lock"), 3);
    fx.process(50, &["agy", &format!("--conversation={A}")], "");
    symlink(
        fx.p(&format!("data/presence/{A}.lock")),
        fx.p("proc/50/fd/3"),
    )
    .unwrap();
    let rows: Vec<_> = discover_agy(&fx.roots())
        .into_iter()
        .map(|e| (e.pid, e.session_id))
        .collect();
    assert_eq!(rows, vec![(50, A.to_string())]);
}

fn agy_row(pid: u32, data_dir: &str) -> AgyEndpoint {
    AgyEndpoint {
        data_dir: PathBuf::from(data_dir),
        pid,
        session_id: A.into(),
        cwd: PathBuf::from("/w"),
        generation: None,
    }
}

/// Callers pick a transcript reader by `harness` and find the transcript under
/// `config_dir`, so both are pinned.
#[test]
fn an_agy_json_row_names_harness_agy_and_the_data_dir() {
    let e = agy_row(9, "/h/.gemini/antigravity-cli");
    assert_eq!(
        Session::Agy(e.clone()).json_row(),
        serde_json::json!({
            "key": e.key(),
            "harness": "agy",
            "pid": 9,
            "config_dir": "/h/.gemini/antigravity-cli",
            "session_id": A,
            "cwd": "/w",
            "name": null,
            "status": null,
        })
    );
}

/// The store identity is the data dir and the conversation, never the pid: a notice cursor
/// survives an agy restart.
#[test]
fn an_agy_storage_id_ignores_the_pid_and_keeps_data_dirs_apart() {
    let id = |pid, dir| Session::Agy(agy_row(pid, dir)).storage_id();
    assert_eq!(id(9, "/a"), id(10, "/a"));
    assert_ne!(id(9, "/a"), id(9, "/b"));
    assert_eq!(id(9, "/a").1, 0);
    assert!(id(9, "/a").0.starts_with("agy-") && id(9, "/a").0.ends_with(A));
}

/// ask_target (the local operator's ask, which has no session to receive a notice) and send
/// refuse an agy target with their named reasons; ask_session asks agy by notices (agy_ask.rs).
#[tokio::test]
async fn ask_target_and_send_refuse_an_agy_target() {
    use session_bridge_mcp::tools::{ask_target, send_target};
    let d = tempfile::tempdir().unwrap();
    let roots = Roots {
        proc_root: d.path().join("proc"),
        socks: d.path().join("socks"),
    };
    let state = d.path().join("state");
    let target = Session::Agy(agy_row(9, "/h/.gemini/antigravity-cli"));
    let ask = ask_target(
        &target,
        "kat:1",
        &serde_json::from_value(serde_json::json!({"target": A, "question": "q"})).unwrap(),
        None,
        &roots,
        &state,
    )
    .await
    .unwrap_err();
    assert_eq!(
        ask.to_string(),
        "an agy session answers by a notice addressed to the asking session, and this asker has none: ask from a live session with ask_session"
    );
    let send = send_target(
        &target,
        "kat:1",
        None,
        &serde_json::from_value(serde_json::json!({"target": A, "message": "m"})).unwrap(),
        &roots,
    )
    .await
    .unwrap_err();
    assert_eq!(
        send.to_string(),
        "a message to a Claude Code or agy session needs a live sending session, which this sender is not: send it from a session with send_message"
    );
}

#[test]
fn agy_caller_resolves_by_pid_or_env_and_fails_closed_when_ambiguous() {
    let t = Tree::new("bash", "agy");
    let a = Session::Agy(AgyEndpoint {
        data_dir: t.d.path().join("data"),
        pid: 31,
        session_id: A.into(),
        cwd: t.d.path().into(),
        generation: None,
    });
    let b = Session::Agy(AgyEndpoint {
        data_dir: t.d.path().join("data"),
        pid: 31,
        session_id: B.into(),
        cwd: t.d.path().into(),
        generation: None,
    });
    let none = |_: &str| None;
    // Unique presence lock on the parent agy pid identifies the caller without env.
    assert_eq!(
        t.caller(std::slice::from_ref(&a), &none).as_deref(),
        Some(A)
    );

    // Multiple locks on one agy pid without ANTIGRAVITY_CONVERSATION_ID fail closed.
    let err = session_bridge_mcp::sessions::caller_session(
        &[a.clone(), b.clone()],
        &t.roots,
        32,
        &serde_json::json!({}),
        &none,
    )
    .unwrap_err();
    assert!(err.to_string().contains("ambiguous"));

    // ANTIGRAVITY_CONVERSATION_ID disambiguates.
    let env_b = |k: &str| match k {
        "ANTIGRAVITY_CONVERSATION_ID" => Some(B.to_string()),
        "ANTIGRAVITY_APP_DATA_DIR" => Some(t.d.path().join("data").display().to_string()),
        _ => None,
    };
    assert_eq!(t.caller(&[a.clone(), b], &env_b).as_deref(), Some(B));

    // Daemon-spawned MCP server (no agy ancestor) still resolves via ANTIGRAVITY_CONVERSATION_ID.
    let daemon = Tree::new("bash", "bash");
    let a_daemon = Session::Agy(AgyEndpoint {
        data_dir: daemon.d.path().join("data"),
        pid: 999,
        session_id: A.into(),
        cwd: daemon.d.path().into(),
        generation: None,
    });
    let env_a = |k: &str| match k {
        "ANTIGRAVITY_CONVERSATION_ID" => Some(A.to_string()),
        "ANTIGRAVITY_APP_DATA_DIR" => Some(daemon.d.path().join("data").display().to_string()),
        _ => None,
    };
    assert_eq!(daemon.caller(&[a_daemon], &env_a).as_deref(), Some(A));
}

#[tokio::test]
async fn agy_hook_normalizes_camel_case_and_delivers_addressed_and_broadcast_notices() {
    use session_bridge_mcp::{agy_hook, store::Store, tools::post_notice};
    let d = tempfile::tempdir().unwrap();
    let repo = d.path().join("repo");
    fs::create_dir_all(&repo).unwrap();
    assert!(std::process::Command::new("git")
        .args(["init", "-q"])
        .current_dir(&repo)
        .status()
        .unwrap()
        .success());
    let roots = Roots {
        proc_root: d.path().join("proc"),
        socks: d.path().join("socks"),
    };
    let state = d.path().join("state");
    fs::create_dir_all(&state).unwrap();

    let agy_ep = AgyEndpoint {
        data_dir: d.path().join("data"),
        pid: 9,
        session_id: A.into(),
        cwd: repo.clone(),
        generation: None,
    };
    let target = Session::Agy(agy_ep.clone());
    let caller = Session::Claude(session_bridge_mcp::endpoints::Endpoint {
        profile: ".claude-kat".into(),
        config_dir: d.path().join(".claude-kat"),
        pid: 5,
        session_id: C.into(),
        name: Some("sender".into()),
        kind: None,
        status: None,
        launch_cwd: repo.clone(),
        repo: None,
        socket: None,
    });

    // Post an addressed notice to agy.
    let res = post_notice(
        &caller,
        &[caller.clone(), target.clone()],
        serde_json::from_value(serde_json::json!({
            "title": "Heads up",
            "body": "API changed:\n\n- one\n\t- nested\n\n```\nfn x()\n```",
            "to": A
        }))
        .unwrap(),
        &roots,
        &state,
    )
    .await
    .unwrap();
    assert!(res.contains("Posted notice"));

    let store = Store::open(&state.join("notices.db")).unwrap();

    // Normalize an agy PreInvocation payload (using workspacePaths fallback when cwd is omitted).
    let raw = serde_json::json!({
        "conversationId": A,
        "workspacePaths": [repo.to_string_lossy()],
        "transcriptPath": d.path().join("transcript.jsonl").to_string_lossy(),
        "hookEventName": "PreInvocation",
        "invocationNum": 2
    })
    .to_string();
    let input = agy_hook::normalize(&raw).unwrap();
    assert_eq!(input.session_id, A);
    assert_eq!(input.cwd, repo.to_string_lossy());

    // PreInvocation delivers the addressed notice via injectSteps, as systemMessage text only:
    // agy rejects a string metadata.user_markdown and drops the whole injection.
    let out = agy_hook::handle(
        "pre-invocation",
        &input,
        &agy_ep,
        &roots,
        &state,
        &store,
        1_000_000,
        &|_, _| None,
    )
    .unwrap();
    let v: serde_json::Value = serde_json::from_str(&out).unwrap();
    let sys = &v["injectSteps"][0]["systemMessage"];
    assert!(sys["systemMessage"].as_str().unwrap().contains("Heads up"));
    // The model reads the lines as the sender wrote them.
    assert!(
        sys["systemMessage"].as_str().unwrap().contains(
            "\n<cross-session-message>\nAPI changed:\n\n- one\n\t- nested\n\n```\nfn x()\n```\n</cross-session-message>\n"
        ),
        "{out}"
    );
    assert_eq!(
        sys.as_object().unwrap().keys().collect::<Vec<_>>(),
        ["systemMessage"],
        "{out}"
    );

    // Post a repo broadcast notice; first pre-invocation queues it, settle_pending marks it
    // unfiltered, and the next pre-invocation delivers it.
    post_notice(
        &caller,
        &[caller.clone(), target.clone()],
        serde_json::from_value(serde_json::json!({
            "title": "Repo broadcast",
            "body": "Schema bumped"
        }))
        .unwrap(),
        &roots,
        &state,
    )
    .await
    .unwrap();

    let spawned = std::cell::RefCell::new(None);
    let _ = agy_hook::handle(
        "pre-invocation",
        &input,
        &agy_ep,
        &roots,
        &state,
        &store,
        2_000_000,
        &|prof, _| {
            *spawned.borrow_mut() = Some(prof.to_string());
            Some(99999)
        },
    );
    let profile = spawned.into_inner().expect("expected agy-filter spawn");
    agy_hook::settle_pending(&state, &profile);

    let out2 = agy_hook::handle(
        "pre-invocation",
        &input,
        &agy_ep,
        &roots,
        &state,
        &store,
        2_005_000,
        &|_, _| None,
    )
    .unwrap();
    let v2: serde_json::Value = serde_json::from_str(&out2).unwrap();
    let text2 = v2["injectSteps"][0]["systemMessage"]["systemMessage"]
        .as_str()
        .unwrap();
    assert!(text2.contains("Repo broadcast"));
    assert!(text2.contains(agy_hook::UNFILTERED_REASON));

    // Subagent payloads (agentId present) are ignored.
    assert!(agy_hook::normalize(
        &serde_json::json!({"conversationId": A, "agentId": "sub-1"}).to_string()
    )
    .is_none());
}
