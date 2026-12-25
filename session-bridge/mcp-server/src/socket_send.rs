//! Delivery of an addressed notice by the messaging socket of a Claude Code session.
//!
//! Claude Code listens on `/run/user/<uid>/cc-socks/<pid>.sock`. One JSON line there is a user
//! message: it lands in the session's inbox and wakes an idle session, the same wire form that
//! Claude Code's own `SendMessage(to="uds:...")` writes (measured on 2.1.351). The `dm.ts` mod
//! does this for a Claude caller. This module does it for an agy or Codex caller, which has no
//! `SendMessage`. The line carries no `from`: Claude Code answers a message without one the way
//! its text says, and the text names `post_notice(to=...)` as the way back.

use crate::agy_send::MESSAGE_TITLE;
use crate::deliver::{clean, reply_call, AUTHORITY};
use std::io::Write;
use std::os::unix::net::UnixStream;
use std::path::Path;
use std::time::Duration;

/// The tag Claude Code puts around a message from another session.
const TAG: &str = "cross-session-message";

/// How long a connect or a write may take before the notice goes to the queue instead.
const IO_TIMEOUT: Duration = Duration::from_secs(2);

/// `s` with no control character left, except that a line break stays, and with every
/// `<cross-session-message` or `</cross-session-message` made harmless. A notice text can then
/// neither close the wrapper early nor open a second one that claims another sender.
fn tame(s: &str) -> String {
    let kept: String = s
        .chars()
        .map(|c| if c == '\n' || !c.is_control() { c } else { ' ' })
        .collect();
    kept.replace(&format!("</{TAG}"), &format!("[/{TAG}"))
        .replace(&format!("<{TAG}"), &format!("[{TAG}"))
}

/// The notice as the text of a message: title, body, refs, that it is information, and the way back.
/// `reply_to` is the session id that the receiver answers (`reply_call`). The fixed title of a
/// `send_message` says nothing, and a receiver shows the first line as the preview: it is left out.
pub fn notice_text(reply_to: &str, title: &str, body: &str, refs: &[String]) -> String {
    let title = if title == MESSAGE_TITLE { "" } else { title };
    let mut parts = vec![tame(title), tame(body)];
    let refs: Vec<String> = refs.iter().map(|r| clean(r)).collect();
    if !refs.is_empty() {
        parts.push(format!("Refs: {}", refs.join(", ")));
    }
    parts.push(format!("{AUTHORITY} To reply: {}.", reply_call(reply_to)));
    let parts: Vec<String> = parts.into_iter().filter(|p| !p.is_empty()).collect();
    parts.join("\n")
}

/// The text of the user message: `notice_text` in the wrapper with the sender's name. `sender`
/// names the sending session (it is one line, without a double quote).
pub fn content(sender: &str, reply_to: &str, title: &str, body: &str, refs: &[String]) -> String {
    let sender = clean(sender).replace('"', "'");
    format!(
        "<{TAG} from-name=\"{sender}\">\n{}\n</{TAG}>",
        notice_text(reply_to, title, body, refs)
    )
}

/// The wire line for `content`, with its newline. `msg_id` is a unique id.
pub fn wire_line(content: &str, msg_id: &str) -> String {
    let v = serde_json::json!({
        "msgV": 1,
        "msg_id": msg_id,
        "type": "user",
        "message": {"role": "user", "content": content},
        "priority": "next",
    });
    format!("{v}\n")
}

/// A unique id for one message, in the 8-4-4-4-12 hex shape of the ids Claude Code makes: the clock,
/// the process id and a counter, so two sends in one nanosecond differ.
pub fn new_msg_id() -> String {
    use std::sync::atomic::{AtomicU64, Ordering};
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let n = COUNTER.fetch_add(1, Ordering::Relaxed);
    let hex = format!(
        "{:016x}{:08x}{:08x}",
        nanos as u64,
        std::process::id(),
        n as u32
    );
    format!(
        "{}-{}-{}-{}-{}",
        &hex[0..8],
        &hex[8..12],
        &hex[12..16],
        &hex[16..20],
        &hex[20..32]
    )
}

/// Write `line` to the socket at `path` and close it. Any failure, a missing socket included, is an
/// error: the caller then queues the notice.
pub fn send(path: &Path, line: &str) -> std::io::Result<()> {
    let mut s = UnixStream::connect(path)?;
    s.set_write_timeout(Some(IO_TIMEOUT))?;
    s.write_all(line.as_bytes())?;
    s.flush()?;
    s.shutdown(std::net::Shutdown::Write)
}
