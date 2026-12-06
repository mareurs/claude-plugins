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
    assert_eq!(discover_agy(&fx.roots()), vec![]);
}

/// overseer drops its whole Agents list on a row without a string `cwd`, so a process whose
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
    assert!(line.contains(" pid=9 "), "{line}");
}

/// agy started from a Claude Code terminal (pid 30 -> agy 31 -> agy's MCP server 32). A call
/// from agy's MCP server is agy's, not the outer Claude session's: the walk stops at agy.
#[test]
fn an_agy_host_between_the_caller_and_claude_keeps_the_call_from_claude() {
    use session_bridge_mcp::sessions::caller_session;
    let d = tempfile::tempdir().unwrap();
    let home = d.path().join(".claude");
    let proc = d.path().join("proc");
    std::fs::create_dir_all(home.join("sessions")).unwrap();
    for pid in ["30", "31", "32"] {
        std::fs::create_dir_all(proc.join(pid)).unwrap();
    }
    std::fs::write(proc.join("30/cmdline"), b"claude\0").unwrap();
    std::fs::write(
        proc.join("30/environ"),
        format!("CLAUDE_CONFIG_DIR={}\0", home.display()),
    )
    .unwrap();
    std::fs::write(proc.join("30/status"), "PPid:\t1\n").unwrap();
    std::fs::write(proc.join("31/status"), "PPid:\t30\n").unwrap();
    std::fs::write(proc.join("32/status"), "PPid:\t31\n").unwrap();
    symlink(d.path(), proc.join("30/cwd")).unwrap();
    let c = "33333333-3333-7333-8333-333333333333";
    std::fs::write(
        home.join("sessions/30.json"),
        serde_json::json!({"pid":30,"sessionId":c,"cwd":d.path()}).to_string(),
    )
    .unwrap();
    let roots = Roots {
        proc_root: proc,
        socks: d.path().join("socks"),
    };
    let mut sessions: Vec<Session> = session_bridge_mcp::endpoints::discover(&roots)
        .into_iter()
        .map(Session::Claude)
        .collect();
    let none = |_: &str| None;
    let control = caller_session(&sessions, &roots, 32, &serde_json::json!({}), &none)
        .unwrap()
        .expect("control: without an agy row the walk reaches Claude");
    assert_eq!(control.session_id(), c);
    sessions.push(Session::Agy(AgyEndpoint {
        data_dir: d.path().join("agy"),
        pid: 31,
        session_id: A.into(),
        cwd: d.path().into(),
        generation: None,
    }));
    let caller = caller_session(&sessions, &roots, 32, &serde_json::json!({}), &none).unwrap();
    assert!(
        caller.is_none(),
        "attributed to {:?}",
        caller.map(|s| s.identity())
    );
}
