use rusqlite::Connection;
use session_bridge_mcp::{
    agy::{agy_summary, AgyEndpoint},
    sessions::Session,
};
use std::path::{Path, PathBuf};

const ID: &str = "2723b13a-b601-49ac-9238-c55d206980cf";

/// A data dir holding agy's `conversation_summaries.db` with the columns the bridge reads.
fn data_dir_with(rows: &[(&str, &str, &str)]) -> tempfile::TempDir {
    let d = tempfile::tempdir().unwrap();
    let c = Connection::open(d.path().join("conversation_summaries.db")).unwrap();
    c.execute_batch(
        "CREATE TABLE conversation_summaries (conversation_id text PRIMARY KEY, title text NOT NULL DEFAULT '', status text NOT NULL DEFAULT '');",
    )
    .unwrap();
    for (id, title, status) in rows {
        c.execute(
            "INSERT INTO conversation_summaries VALUES (?1, ?2, ?3)",
            [id, title, status],
        )
        .unwrap();
    }
    d
}

#[test]
fn a_running_conversation_gives_its_title_and_running() {
    let d = data_dir_with(&[(
        ID,
        "Workspace Refactoring Review",
        "CASCADE_RUN_STATUS_RUNNING",
    )]);
    assert_eq!(
        agy_summary(d.path(), ID),
        (
            Some("Workspace Refactoring Review".into()),
            Some("running".into())
        )
    );
}

#[test]
fn an_idle_conversation_gives_idle() {
    let d = data_dir_with(&[(ID, "T", "CASCADE_RUN_STATUS_IDLE")]);
    assert_eq!(agy_summary(d.path(), ID).1, Some("idle".into()));
}

#[test]
fn an_empty_or_blank_title_is_null() {
    for title in ["", "   "] {
        let d = data_dir_with(&[(ID, title, "CASCADE_RUN_STATUS_IDLE")]);
        assert_eq!(agy_summary(d.path(), ID).0, None, "title {title:?}");
    }
}

#[test]
fn an_unknown_or_empty_status_is_null() {
    for status in ["", "CASCADE_RUN_STATUS_SOMETHING_NEW"] {
        let d = data_dir_with(&[(ID, "T", status)]);
        assert_eq!(agy_summary(d.path(), ID).1, None, "status {status:?}");
    }
}

#[test]
fn an_unknown_conversation_a_missing_file_and_a_non_database_are_null() {
    let d = data_dir_with(&[("other", "T", "CASCADE_RUN_STATUS_IDLE")]);
    assert_eq!(agy_summary(d.path(), ID), (None, None));
    let empty = tempfile::tempdir().unwrap();
    assert_eq!(agy_summary(empty.path(), ID), (None, None));
    // A missing file must not be created by the read.
    assert!(!empty.path().join("conversation_summaries.db").exists());
    std::fs::write(
        empty.path().join("conversation_summaries.db"),
        b"not a database",
    )
    .unwrap();
    assert_eq!(agy_summary(empty.path(), ID), (None, None));
}

#[test]
fn a_table_with_other_columns_is_null_not_a_crash() {
    let d = tempfile::tempdir().unwrap();
    let c = Connection::open(d.path().join("conversation_summaries.db")).unwrap();
    c.execute_batch("CREATE TABLE conversation_summaries (conversation_id text, label text);")
        .unwrap();
    assert_eq!(agy_summary(d.path(), ID), (None, None));
}

/// A writer that holds an exclusive lock (rollback-journal mode) makes the read give up after a
/// short wait and return null; it never blocks the caller for long.
#[test]
fn a_locked_database_is_null_after_a_short_wait() {
    let d = data_dir_with(&[(ID, "T", "CASCADE_RUN_STATUS_IDLE")]);
    let writer = Connection::open(d.path().join("conversation_summaries.db")).unwrap();
    writer.execute_batch("BEGIN EXCLUSIVE;").unwrap();
    let t = std::time::Instant::now();
    assert_eq!(agy_summary(d.path(), ID), (None, None));
    assert!(
        t.elapsed() < std::time::Duration::from_secs(2),
        "{:?}",
        t.elapsed()
    );
}

/// The database is only read: the file is unchanged after a read.
#[test]
fn the_read_leaves_the_database_unchanged() {
    let d = data_dir_with(&[(ID, "T", "CASCADE_RUN_STATUS_IDLE")]);
    let p = d.path().join("conversation_summaries.db");
    let before = std::fs::read(&p).unwrap();
    let _ = agy_summary(d.path(), ID);
    assert_eq!(std::fs::read(&p).unwrap(), before);
}

fn endpoint(data_dir: &Path) -> AgyEndpoint {
    AgyEndpoint {
        data_dir: data_dir.to_path_buf(),
        pid: 9,
        session_id: ID.into(),
        cwd: PathBuf::from("/w"),
        generation: None,
    }
}

/// `sessions --json` and `list_sessions` show the same name and status.
#[test]
fn the_json_row_and_the_listing_line_carry_name_and_status() {
    let d = data_dir_with(&[(
        ID,
        "Workspace Refactoring Review",
        "CASCADE_RUN_STATUS_RUNNING",
    )]);
    let s = Session::Agy(endpoint(d.path()));
    let row = s.json_row();
    assert_eq!(row["name"], "Workspace Refactoring Review");
    assert_eq!(row["status"], "running");
    let line = s.render(false);
    assert!(
        line.contains(" name=Workspace Refactoring Review "),
        "{line}"
    );
    assert!(line.contains(" status=running "), "{line}");
}

#[test]
fn without_a_database_the_row_keeps_null_and_the_line_shows_dashes() {
    let d = tempfile::tempdir().unwrap();
    let s = Session::Agy(endpoint(d.path()));
    let row = s.json_row();
    assert!(row["name"].is_null() && row["status"].is_null());
    let line = s.render(false);
    assert!(line.contains(" name=- "), "{line}");
    assert!(line.contains(" status=- "), "{line}");
}
