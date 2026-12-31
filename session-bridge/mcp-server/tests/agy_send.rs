//! `send_message` to a live agy conversation: the message goes in as an addressed notice, the
//! conversation's `agy-wait` ends (which wakes an idle agy), its PreInvocation hook hands the
//! notice to the model, and the sender sees that in the receiver's cursor.
use session_bridge_mcp::{
    agy::AgyEndpoint,
    agy_hook,
    agy_send::{send_agy, wait, waiting},
    endpoints::{Endpoint, Roots},
    hook::now_ms,
    sessions::Session,
    state::{endpoint_path, load_or_default},
    store::Store,
};
use std::{
    cell::Cell,
    fs,
    path::{Path, PathBuf},
    process::Command,
};

const AGY: &str = "11111111-1111-4111-8111-111111111111";
const OTHER: &str = "44444444-4444-4444-8444-444444444444";
const SENDER: &str = "33333333-3333-4333-8333-333333333333";

struct World {
    d: tempfile::TempDir,
    state: PathBuf,
    roots: Roots,
    agy: AgyEndpoint,
    sender: Session,
}

impl World {
    fn process(&self, pid: u32, argv: &[&str]) {
        let p = self.roots.proc_root.join(pid.to_string());
        fs::create_dir_all(&p).unwrap();
        fs::write(p.join("cmdline"), format!("{}\0", argv.join("\0"))).unwrap();
    }
    fn store(&self) -> Store {
        Store::open(&self.state.join("notices.db")).unwrap()
    }
    fn hook(&self, now: i64) -> Option<String> {
        let raw = serde_json::json!({"conversationId": AGY, "cwd": self.agy.cwd}).to_string();
        let input = agy_hook::normalize(&raw).unwrap();
        agy_hook::handle(
            "pre-invocation",
            &input,
            &self.agy,
            &self.roots,
            &self.state,
            &self.store(),
            now,
            &|_, _| None,
        )
    }
    fn stop(&self, now: i64, fields: serde_json::Value) -> Option<String> {
        agy_hook::stop(
            &fields.to_string(),
            &self.agy,
            &self.roots,
            &self.state,
            now,
        )
    }
    async fn send(&self, message: &str, timeout_s: u64) -> anyhow::Result<(String, String)> {
        send_agy(
            &self.sender,
            &self.agy,
            message,
            timeout_s,
            &self.roots,
            &self.state,
        )
        .await
        .map(|r| (r.status.to_string(), r.reason))
    }
    fn summary(&self, status: &str) {
        let c = rusqlite::Connection::open(self.agy.data_dir.join("conversation_summaries.db"))
            .unwrap();
        c.execute_batch(&format!(
            "CREATE TABLE conversation_summaries (conversation_id TEXT, title TEXT, status TEXT);
             INSERT INTO conversation_summaries VALUES ('{AGY}', 't', '{status}');"
        ))
        .unwrap();
    }
}

fn world() -> World {
    let d = tempfile::tempdir().unwrap();
    let repo = d.path().join("repo");
    let state = d.path().join("state");
    let data_dir = d.path().join("data");
    for p in [&repo, &state, &data_dir, &d.path().join("proc")] {
        fs::create_dir_all(p).unwrap();
    }
    assert!(Command::new("git")
        .args(["init", "-q"])
        .current_dir(&repo)
        .status()
        .unwrap()
        .success());
    let w = World {
        state,
        roots: Roots {
            proc_root: d.path().join("proc"),
            socks: d.path().join("socks"),
        },
        agy: AgyEndpoint {
            data_dir,
            pid: 9,
            session_id: AGY.into(),
            cwd: repo.clone(),
            generation: None,
        },
        sender: claude(d.path(), &repo),
        d,
    };
    w.process(9, &["agy"]);
    w.store();
    w
}

fn claude(root: &Path, repo: &Path) -> Session {
    Session::Claude(Endpoint {
        profile: ".claude-kat".into(),
        config_dir: root.join(".claude-kat"),
        pid: 5,
        session_id: SENDER.into(),
        name: Some("sender".into()),
        kind: None,
        status: None,
        launch_cwd: repo.to_path_buf(),
        repo: None,
        socket: None,
    })
}

fn never(_: u64) {
    panic!("the wait must end without a sleep");
}

#[test]
fn a_wait_is_seen_only_for_its_own_conversation() {
    let w = world();
    assert!(!waiting(&w.roots, AGY));
    w.process(20, &["/h/.cargo/bin/session-bridge", "agy-wait", OTHER]);
    w.process(
        21,
        &["bash", "-c", &format!("session-bridge agy-wait {AGY}")],
    );
    w.process(22, &["session-bridge", "serve", AGY]);
    assert!(!waiting(&w.roots, AGY), "a shell line is not the wait");
    w.process(23, &["/h/.cargo/bin/session-bridge", "agy-wait", AGY]);
    assert!(waiting(&w.roots, AGY));
}

fn done() -> serde_json::Value {
    serde_json::json!({"terminationReason": "NO_TOOL_CALL"})
}

#[test]
fn the_stop_hook_keeps_the_turn_going_once_to_start_the_wait() {
    let w = world();
    let out = w.stop(1_000_000_000, done()).expect("asked");
    let out: serde_json::Value = serde_json::from_str(&out).unwrap();
    assert_eq!(out["decision"], "continue");
    let reason = out["reason"].as_str().unwrap();
    assert!(
        reason.contains(&format!("session-bridge agy-wait {AGY}")),
        "{reason}"
    );
    // In the sandbox the store is not there: the first call failed and cost a second one.
    assert!(reason.contains("BypassSandbox true"), "{reason}");

    let mut again = done();
    again["continuationActive"] = true.into();
    assert!(
        w.stop(1_000_000_001, again).is_none(),
        "asked once per turn"
    );
    for reason in ["USER_CANCELED", "ERROR", "MAX_INVOCATIONS"] {
        let end = serde_json::json!({ "terminationReason": reason });
        assert!(w.stop(1_000_000_001, end).is_none(), "{reason}");
    }
}

#[test]
fn the_stop_hook_asks_at_most_ten_times_an_hour() {
    let w = world();
    let t = 1_000_000_000;
    let asked = (0..15).filter(|i| w.stop(t + i, done()).is_some()).count();
    assert_eq!(asked, 10);
    assert!(w.stop(t + 3_600_100, done()).is_some());
}

#[test]
fn the_stop_hook_asks_nothing_while_a_wait_runs_or_in_print_mode() {
    let w = world();
    w.process(23, &["session-bridge", "agy-wait", AGY]);
    assert!(w.stop(1_000_000_000, done()).is_none());
    fs::remove_dir_all(w.roots.proc_root.join("23")).unwrap();
    for flag in ["-p", "-p=do it", "--print", "--prompt=x"] {
        w.process(9, &["agy", flag]);
        assert!(w.stop(1_000_000_000, done()).is_none(), "{flag}");
    }
    // A driver over stdin: both flags belong to print mode.
    for argv in [
        ["agy", "--input-format", "stream-json"],
        ["agy", "--output-format=stream-json", "--model"],
    ] {
        w.process(9, &argv);
        assert!(w.stop(1_000_000_000, done()).is_none(), "{argv:?}");
    }
    // An interactive session with a first prompt stays open.
    w.process(9, &["agy", "--prompt-interactive", "p"]);
    assert!(w.stop(1_000_000_000, done()).is_some());
}

#[tokio::test]
async fn a_message_ends_the_wait_reaches_the_model_once_and_the_next_wait_waits() {
    let w = world();
    w.process(23, &["session-bridge", "agy-wait", AGY]);
    let (status, reason) = w.send("please run the tests", 1).await.unwrap();
    assert_eq!(status, "queued");
    assert!(reason.contains("a wait runs there"), "{reason}");
    fs::remove_dir_all(w.roots.proc_root.join("23")).unwrap();

    let text = wait(&w.roots, &w.state, AGY, &never).unwrap();
    assert!(text.contains("Run this same command again"), "{text}");

    // The turn that the end of the wait starts: the hook hands the message over.
    let out = w.hook(1_000_000_000).unwrap();
    assert!(out.contains("please run the tests"), "{out}");
    assert!(out.contains(SENDER), "the reply address: {out}");

    // Handed over: a new wait does not end at once for the same message.
    let polls = Cell::new(0);
    let text = wait(&w.roots, &w.state, AGY, &|_| {
        polls.set(polls.get() + 1);
        if polls.get() == 3 {
            futures_block(w.send("second", 1));
        }
    })
    .unwrap();
    assert_eq!(polls.get(), 3);
    assert!(text.contains("in your context"), "{text}");
}

/// Run a send from inside the synchronous wait loop, on a thread with its own runtime.
fn futures_block<F: std::future::Future>(f: F)
where
    F::Output: std::fmt::Debug,
{
    let mut f = std::pin::pin!(f);
    let waker = std::task::Waker::noop();
    let mut cx = std::task::Context::from_waker(waker);
    // The notice is posted before the first await, which is all the wait loop needs.
    let _ = f.as_mut().poll(&mut cx);
}

#[tokio::test]
async fn a_message_for_another_conversation_does_not_end_the_wait() {
    let w = world();
    let mut other = w.agy.clone();
    other.session_id = OTHER.into();
    send_agy(&w.sender, &other, "not for you", 1, &w.roots, &w.state)
        .await
        .unwrap();
    let polls = Cell::new(0);
    wait(&w.roots, &w.state, AGY, &|_| {
        polls.set(polls.get() + 1);
        if polls.get() == 2 {
            futures_block(w.send("for you", 1));
        }
    })
    .unwrap();
    assert_eq!(polls.get(), 2);
}

#[tokio::test]
async fn the_sender_sees_that_the_hook_handed_the_message_over() {
    let w = world();
    let send = w.send("hello", 10);
    let hand_over = async {
        tokio::time::sleep(std::time::Duration::from_millis(100)).await;
        w.hook(1_000_000_000)
    };
    let (sent, out) = tokio::join!(send, hand_over);
    assert_eq!(sent.unwrap().0, "observed");
    assert!(out.unwrap().contains("hello"));
}

#[tokio::test]
async fn an_idle_conversation_without_a_wait_answers_queued_at_once() {
    let w = world();
    w.summary("CASCADE_RUN_STATUS_IDLE");
    let start = std::time::Instant::now();
    let (status, reason) = w.send("hello", 20).await.unwrap();
    assert!(start.elapsed().as_secs() < 5);
    assert_eq!(status, "queued");
    assert!(reason.contains("no wait runs there"), "{reason}");
}

#[tokio::test]
async fn an_empty_or_too_long_message_is_refused_and_posts_nothing() {
    let w = world();
    for m in ["  ".to_string(), "a\0b".into(), "x".repeat(4801)] {
        assert!(w.send(&m, 1).await.is_err());
    }
    assert!(w.store().direct_after(AGY, 0, 8).unwrap().is_empty());
    assert!(w.d.path().exists());
}

#[tokio::test]
async fn many_messages_in_an_hour_stop_the_request_to_wait_again() {
    let w = world();
    w.summary("CASCADE_RUN_STATUS_IDLE");
    let asked = || {
        let path = endpoint_path(&w.state, &w.agy.storage_profile(), 0);
        load_or_default(&path).wake_ms.len()
    };
    for i in 0..10 {
        w.send(&format!("m{i}"), 1).await.unwrap();
    }
    let text = wait(&w.roots, &w.state, AGY, &never).unwrap();
    assert!(text.contains("Run this same command again"), "{text}");
    assert!(w.stop(now_ms(), done()).is_some(), "ten are allowed");
    assert_eq!(asked(), 1);

    w.send("m10", 1).await.unwrap();
    let text = wait(&w.roots, &w.state, AGY, &never).unwrap();
    assert!(text.contains("do not run this command again"), "{text}");
    // The Stop hook must not spend a turn on the command that `wait` just forbade.
    let now = now_ms();
    assert_eq!(w.stop(now, done()), None);
    assert_eq!(asked(), 1, "a request that was not made is not counted");
    assert!(
        w.stop(now + 3_600_100, done()).is_some(),
        "the hour is over"
    );
}

#[tokio::test]
async fn messages_for_another_conversation_or_a_missing_store_do_not_silence_the_stop_hook() {
    let w = world();
    let mut other = w.agy.clone();
    other.session_id = OTHER.into();
    for i in 0..11 {
        send_agy(&w.sender, &other, &format!("m{i}"), 1, &w.roots, &w.state)
            .await
            .unwrap();
    }
    assert!(w.stop(now_ms(), done()).is_some());
    fs::remove_file(w.state.join("notices.db")).unwrap();
    assert!(w.stop(now_ms(), done()).is_some());
}

#[test]
fn a_second_wait_ends_at_once_and_a_bad_id_or_missing_store_is_an_error() {
    let w = world();
    w.process(23, &["session-bridge", "agy-wait", AGY]);
    let text = wait(&w.roots, &w.state, AGY, &never).unwrap();
    assert!(text.contains("already runs"), "{text}");
    assert!(wait(&w.roots, &w.state, "../x", &never).is_err());
    assert!(wait(&w.roots, &w.d.path().join("none"), OTHER, &never).is_err());
}

#[test]
fn a_wait_ends_when_the_conversation_it_saw_live_is_gone() {
    let w = world();
    let fd = w.roots.proc_root.join("9/fd");
    fs::create_dir_all(&fd).unwrap();
    fs::write(w.roots.proc_root.join("9/environ"), "").unwrap();
    std::os::unix::fs::symlink(&w.agy.cwd, w.roots.proc_root.join("9/cwd")).unwrap();
    let lock = w.agy.data_dir.join("presence").join(format!("{AGY}.lock"));
    std::os::unix::fs::symlink(lock, fd.join("7")).unwrap();
    let polls = Cell::new(0);
    let text = wait(&w.roots, &w.state, AGY, &|_| {
        polls.set(polls.get() + 1);
        assert!(polls.get() < 100, "the wait outlives its conversation");
        if polls.get() == 5 {
            fs::remove_dir_all(w.roots.proc_root.join("9")).unwrap();
        }
    })
    .unwrap();
    assert!(text.contains("has ended"), "{text}");
}
