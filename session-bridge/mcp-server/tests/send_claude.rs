//! `send_message` to a Claude Code session is an addressed notice without a title: stored for that
//! session when its socket is not used, refused when it cannot travel as a notice. The delivery by
//! socket is in `socket_send.rs`. A notices.db left behind by a build that stored direct messages
//! (with a `direct_messages` table) still opens and carries notices.

use session_bridge_mcp::endpoints::{Endpoint, Roots};
use session_bridge_mcp::opencode::OpenCodeEndpoint;
use session_bridge_mcp::sessions::Session;
use session_bridge_mcp::store::{NewNotice, Origin, Store};
use session_bridge_mcp::tools::{send_message, SendMessageArgs};
use std::path::Path;
use tempfile::TempDir;

fn claude(profile: &str, pid: u32, session: &str, root: &Path) -> Session {
    Session::Claude(Endpoint {
        profile: profile.into(),
        config_dir: root.join(profile),
        pid,
        session_id: session.into(),
        name: None,
        kind: None,
        status: None,
        launch_cwd: root.join("repo"),
        repo: None,
        socket: None,
    })
}

fn opencode(id: &str, root: &Path) -> Session {
    Session::OpenCode(OpenCodeEndpoint {
        data_dir: root.join("opencode"),
        session_id: id.into(),
        title: None,
        directory: Some(root.join("repo")),
        running: false,
        last_active_ms: 0,
    })
}

async fn send(
    caller: &Session,
    target: &Session,
    message: &str,
    root: &Path,
) -> anyhow::Result<String> {
    let roots = Roots {
        proc_root: root.join("proc"),
        socks: root.join("socks"),
    };
    let args = SendMessageArgs {
        target: "stef:20".into(),
        message: message.into(),
        timeout_s: None,
    };
    let sessions = vec![target.clone(), caller.clone()];
    send_message(caller, &sessions, &[], args, &roots, &root.join("state")).await
}

#[tokio::test]
async fn send_message_to_claude_is_stored_as_a_notice_for_that_session() {
    let tmp = TempDir::new().unwrap();
    let root = tmp.path();
    std::fs::create_dir_all(root.join("repo")).unwrap();
    assert!(std::process::Command::new("git")
        .args(["init", "-q"])
        .current_dir(root.join("repo"))
        .status()
        .unwrap()
        .success());
    let target = claude(".claude-stef", 20, "S", root);
    let callers = [
        claude(".claude-kat", 5, "K", root),
        opencode("ses_caller1", root),
    ];
    for caller in &callers {
        let res = send(caller, &target, "hello", root).await.unwrap();
        assert!(res.starts_with("Posted notice "), "{res}");
        assert!(res.contains("queued"), "{res}");
    }
    let store = Store::open(&root.join("state/notices.db")).unwrap();
    let got = store.direct_after("S", 0, 10).unwrap();
    let authors: Vec<&str> = got.iter().map(|n| n.author_session.as_str()).collect();
    assert_eq!(authors, ["K", "ses_caller1"]);
    assert!(got.iter().all(|n| n.body == "hello"), "{got:?}");
}

#[tokio::test]
async fn a_message_that_cannot_be_a_notice_is_refused_and_nothing_is_stored() {
    let tmp = TempDir::new().unwrap();
    let root = tmp.path();
    let target = claude(".claude-stef", 20, "S", root);
    let caller = claude(".claude-kat", 5, "K", root);
    for bad in ["  ".to_string(), "a\0b".to_string(), "x".repeat(4801)] {
        let err = send(&caller, &target, &bad, root).await.unwrap_err();
        assert!(
            err.to_string()
                .starts_with("a message to a Claude Code session must contain 1..=4800 characters"),
            "{err}"
        );
    }
    assert!(!root.join("state").exists(), "nothing was written");
}

#[test]
fn leftover_direct_messages_table_still_opens() {
    let tmp = TempDir::new().unwrap();
    let db = tmp.path().join("notices.db");
    {
        let conn = rusqlite::Connection::open(&db).unwrap();
        conn.execute_batch(
            "CREATE TABLE direct_messages (id TEXT PRIMARY KEY, at_ms INTEGER NOT NULL,
                expires_ms INTEGER NOT NULL, target_profile TEXT NOT NULL,
                target_pid INTEGER NOT NULL, target_session TEXT NOT NULL,
                sender TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL,
                delivered_ms INTEGER, target_start_ms INTEGER, target_config_dir TEXT);
             INSERT INTO direct_messages VALUES ('dm-1', 1, 2, '.claude-stef', 20, 'S',
                'kat', 'old', 'pending', NULL, NULL, NULL);",
        )
        .unwrap();
    }
    let store = Store::open(&db).unwrap();
    let seq = store
        .post(NewNotice {
            at_ms: 1000,
            repo: "/work/r".into(),
            author_profile: ".claude-kat".into(),
            author_pid: 2,
            author_session: "sess".into(),
            origin: Origin::Manual,
            patch_id: None,
            title: "t".into(),
            body: "b".into(),
            refs: vec![],
            to_session: None,
        })
        .unwrap();
    let page = store.after("/work/r", 0, (".claude-stef", 1)).unwrap();
    assert_eq!(page.notices.len(), 1);
    assert_eq!(page.notices[0].seq, seq);
    // a second open of the same file works too, and the leftover table is left alone
    drop(store);
    Store::open(&db).unwrap();
    let conn = rusqlite::Connection::open(&db).unwrap();
    let n: i64 = conn
        .query_row("SELECT COUNT(*) FROM direct_messages", [], |r| r.get(0))
        .unwrap();
    assert_eq!(n, 1);
}

#[test]
fn send_message_args_accept_to_as_an_alias_for_target() {
    for key in ["target", "to"] {
        let args: SendMessageArgs =
            serde_json::from_value(serde_json::json!({ key: "stef:20", "message": "hi" }))
                .unwrap_or_else(|e| panic!("{key}: {e}"));
        assert_eq!(args.target, "stef:20");
    }
}
