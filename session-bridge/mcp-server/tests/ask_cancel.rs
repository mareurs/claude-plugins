//! An ask that ends early (the client cancels the call, or the server process stops) kills its
//! fork and leaves its row in `asks.jsonl`, or in `codex-asks.jsonl` for a Codex fork. Checked on
//! the real `serve` process with a stand-in target session and a stand-in `claude` or `codex`.

use serde_json::json;
use std::io::{BufRead, BufReader, Write};
use std::os::unix::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use std::time::{Duration, Instant};

struct World {
    dir: tempfile::TempDir,
    target: Child,
    server: Child,
    stdin: Option<ChildStdin>,
    _stdout: Option<BufReader<ChildStdout>>,
}

impl Drop for World {
    fn drop(&mut self) {
        for child in [&mut self.server, &mut self.target] {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

/// Wait until `f` gives a value, at most `within`.
fn wait_for<T>(within: Duration, what: &str, mut f: impl FnMut() -> Option<T>) -> T {
    let end = Instant::now() + within;
    loop {
        if let Some(v) = f() {
            return v;
        }
        assert!(Instant::now() < end, "timed out waiting for {what}");
        std::thread::sleep(Duration::from_millis(20));
    }
}

fn start_ticks(pid: u32) -> String {
    let stat = std::fs::read_to_string(format!("/proc/{pid}/stat")).unwrap();
    let rest = &stat[stat.rfind(')').unwrap() + 1..];
    rest.split_whitespace().nth(22 - 3).unwrap().to_string()
}

fn cancel(stdin: &mut ChildStdin) {
    writeln!(
        stdin,
        r#"{{"jsonrpc":"2.0","method":"notifications/cancelled","params":{{"requestId":1,"reason":"user"}}}}"#
    )
    .unwrap();
}

/// A number of its own for each temporary directory: the tests run at the same time.
fn dir_number(dir: &Path) -> u64 {
    use std::os::unix::fs::MetadataExt;
    std::fs::metadata(dir).unwrap().ino() % 1_000_000_000_000
}

fn running(pid: &str) -> bool {
    std::fs::read_to_string(format!("/proc/{pid}/status")).is_ok_and(|s| !s.contains("State:\tZ"))
}

/// The handshake of Claude Code, then an `ask_session` call with id 1.
fn handshake_and_ask(server: &mut Child, target: &str) -> (ChildStdin, BufReader<ChildStdout>) {
    let mut stdin = server.stdin.take().unwrap();
    let mut stdout = BufReader::new(server.stdout.take().unwrap());
    // The caller mark gives the call an identity on a machine
    // where no Claude Code process holds this test run.
    writeln!(stdin, r#"{{"jsonrpc":"2.0","id":0,"method":"initialize","params":{{"protocolVersion":"2025-06-18","capabilities":{{}},"clientInfo":{{"name":"t","version":"0"}}}}}}"#).unwrap();
    let mut line = String::new();
    stdout.read_line(&mut line).unwrap();
    assert!(line.contains("\"id\":0"), "{line}");
    writeln!(
        stdin,
        r#"{{"jsonrpc":"2.0","method":"notifications/initialized"}}"#
    )
    .unwrap();
    let call = serde_json::json!({
        "jsonrpc": "2.0", "id": 1, "method": "tools/call",
        "params": {
            "name": "ask_session",
            "arguments": { "target": target, "question": "q" },
            "_meta": { "io.github.mareurs/sessionBridgeCaller": "copilot-agent-host" },
        },
    });
    writeln!(stdin, "{call}").unwrap();
    (stdin, stdout)
}

/// A live Codex thread for discovery: an `app-server` process that holds the rollout open.
const CODEX_HOST: &str = "import sys; f = open(sys.argv[2], 'a'); sys.stdin.read()";

#[derive(Clone, Copy, PartialEq)]
enum Harness {
    Claude,
    Codex,
}

impl World {
    /// A live target session, a server, and an `ask_session` call whose fork runs (and sleeps).
    fn asking(harness: Harness) -> Self {
        Self::asking_with(harness, false)
    }

    /// The same; with `operator`, the process is `session-bridge operator ask` and no server.
    fn asking_with(harness: Harness, operator: bool) -> Self {
        let dir = tempfile::tempdir().unwrap();
        let cfg = dir.path().join(".claude-target");
        std::fs::create_dir_all(cfg.join("sessions")).unwrap();
        std::fs::write(cfg.join(".sb-test-config"), "").unwrap();
        std::fs::write(cfg.join("fake-sleep"), "30").unwrap();
        let codex_home = dir.path().join(".codex");
        let codex_bin = dir.path().join("codex");
        let thread = format!("0a5c0000-0000-7000-8000-{:012}", dir_number(dir.path()));
        let target = if harness == Harness::Claude {
            // Discovery takes a process whose program name is `claude` and that is registered.
            Command::new("/bin/sleep")
                .arg0("claude")
                .arg("60")
                .env("CLAUDE_CONFIG_DIR", &cfg)
                .env_remove("SESSION_BRIDGE_CHILD")
                .current_dir(dir.path())
                .spawn()
                .unwrap()
        } else {
            use std::os::unix::fs::PermissionsExt;
            std::fs::create_dir_all(&codex_home).unwrap();
            let rollout = codex_home.join(format!("rollout-2026-11-16T10-00-00-{thread}.jsonl"));
            let meta = serde_json::json!({
                "type": "session_meta", "payload": { "id": thread, "cwd": dir.path() },
            });
            std::fs::write(&rollout, format!("{meta}\n")).unwrap();
            let pid_file = cfg.join("fake-pid");
            // The recorded process is a child: `codex` can be a wrapper around the real program.
            std::fs::write(
                &codex_bin,
                format!(
                    "#!/bin/sh\nsleep 30 &\necho $! > '{}'\nwait\n",
                    pid_file.display()
                ),
            )
            .unwrap();
            std::fs::set_permissions(&codex_bin, std::fs::Permissions::from_mode(0o755)).unwrap();
            let host = Command::new("python3")
                .args(["-c", CODEX_HOST, "app-server"])
                .arg(&rollout)
                .env("CODEX_HOME", &codex_home)
                .env_remove("SESSION_BRIDGE_CHILD")
                .stdin(Stdio::piped())
                .current_dir(dir.path())
                .spawn()
                .unwrap();
            let fds = format!("/proc/{}/fd", host.id());
            wait_for(Duration::from_secs(10), "the thread's host", || {
                std::fs::read_dir(&fds)
                    .ok()?
                    .flatten()
                    .any(|fd| std::fs::read_link(fd.path()).is_ok_and(|p| p == rollout))
                    .then_some(())
            });
            host
        };
        // Its own id for each world: the tests run at the same time, and one id on two live
        // sessions is refused as ambiguous.
        let session = match harness {
            Harness::Claude => format!("0a5c0000-0000-4000-8000-{:012}", target.id()),
            Harness::Codex => thread,
        };
        let reg = serde_json::json!({
            "pid": target.id(), "sessionId": session, "procStart": start_ticks(target.id()),
        });
        std::fs::write(
            cfg.join("sessions").join(format!("{}.json", target.id())),
            reg.to_string(),
        )
        .unwrap();
        let fake = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/fake-claude.sh");
        let mut server = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
            .args(if operator {
                &["operator", "ask"][..]
            } else {
                &["serve"]
            })
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .env("SESSION_BRIDGE_CLAUDE_BIN", &fake)
            .env("XDG_STATE_HOME", dir.path().join("state"))
            .env("SESSION_BRIDGE_CODEX_BIN", &codex_bin)
            .env("CODEX_HOME", &codex_home)
            .env_remove("CODEX_THREAD_ID")
            .env_remove("CLAUDE_CODE_SESSION_ID")
            .env_remove("ANTIGRAVITY_AGENT")
            .env_remove("ANTIGRAVITY_CONVERSATION_ID")
            .spawn()
            .unwrap();
        let (stdin, stdout) = if operator {
            let key = format!("target:{}", target.id());
            let args = json!({ "key": key, "sessionId": session, "text": "q" });
            write!(server.stdin.take().unwrap(), "{args}").unwrap();
            (None, BufReader::new(server.stdout.take().unwrap()))
        } else {
            let (stdin, stdout) = handshake_and_ask(&mut server, &session);
            (Some(stdin), stdout)
        };
        let world = World {
            dir,
            target,
            server,
            stdin,
            _stdout: Some(stdout),
        };
        wait_for(Duration::from_secs(10), "the fork to start", || {
            world.fork_pid()
        });
        world
    }

    fn fork_pid(&self) -> Option<String> {
        let pid = std::fs::read_to_string(self.dir.path().join(".claude-target/fake-pid")).ok()?;
        (!pid.trim().is_empty()).then(|| pid.trim().to_string())
    }

    /// The one row of the ask log, there well before the fork's own end (30 s).
    fn cancelled_row(&self, within: Duration) {
        fn log_under(dir: &Path) -> Option<PathBuf> {
            std::fs::read_dir(dir).ok()?.flatten().find_map(|e| {
                let p = e.path();
                if p.is_dir() {
                    log_under(&p)
                } else {
                    let name = p.file_name()?;
                    (name == "asks.jsonl" || name == "codex-asks.jsonl").then_some(p)
                }
            })
        }
        let text = wait_for(within, "the row of the ask", || {
            let text = std::fs::read_to_string(log_under(&self.dir.path().join("state"))?).ok()?;
            text.ends_with('\n').then_some(text)
        });
        assert_eq!(text.lines().count(), 1, "{text}");
        let row: serde_json::Value = serde_json::from_str(text.trim()).unwrap();
        assert_eq!(row["error"], "cancelled", "{row}");
        assert_eq!(row["ok"], false, "{row}");
        // A Codex fork reports no cost, so its row holds none.
        let codex = row["target"].as_str().unwrap().starts_with("codex:");
        let cost = if codex { None } else { Some(0.10) };
        assert_eq!(row["cost_usd"].as_f64(), cost, "{row}");
    }

    fn fork_is_gone(&self) {
        let pid = self.fork_pid().unwrap();
        wait_for(Duration::from_secs(2), "the fork to end", || {
            (!running(&pid)).then_some(())
        });
    }
}

#[test]
fn a_cancelled_call_stops_its_fork_and_is_metered() {
    let mut w = World::asking(Harness::Claude);
    cancel(w.stdin.as_mut().unwrap());
    w.cancelled_row(Duration::from_secs(3));
    w.fork_is_gone();
    assert!(
        w.server.try_wait().unwrap().is_none(),
        "the server lives on"
    );
}

#[test]
fn a_server_stopped_by_a_signal_stops_its_fork_and_meters_it() {
    use nix::sys::signal::{kill, Signal};
    for (sig, operator) in [
        (Signal::SIGTERM, false),
        (Signal::SIGINT, false),
        (Signal::SIGHUP, false),
        (Signal::SIGTERM, true),
    ] {
        let mut w = World::asking_with(Harness::Claude, operator);
        kill(nix::unistd::Pid::from_raw(w.server.id() as i32), sig).unwrap();
        w.cancelled_row(Duration::from_secs(3));
        w.fork_is_gone();
        wait_for(Duration::from_secs(3), "the server to end", || {
            w.server.try_wait().unwrap()
        });
    }
}

#[test]
fn a_server_whose_client_closes_stdin_stops_its_fork_and_meters_it() {
    let mut w = World::asking(Harness::Claude);
    drop(w.stdin.take());
    // rmcp gives running calls 5 s to answer after the end of stdin, then cancels them.
    w.cancelled_row(Duration::from_secs(9));
    w.fork_is_gone();
    wait_for(Duration::from_secs(3), "the server to end", || {
        w.server.try_wait().unwrap()
    });
}

/// The signals are caught, so a server that waits for its open stdin would swallow them.
#[test]
fn a_server_whose_service_ends_does_not_wait_for_stdin() {
    let mut w = World::asking(Harness::Claude);
    drop(w._stdout.take());
    // The answer to this line cannot be written, and that ends the service.
    writeln!(
        w.stdin.as_mut().unwrap(),
        "{{\"jsonrpc\":\"2.0\",\"id\":2}}"
    )
    .unwrap();
    wait_for(Duration::from_secs(9), "the server to end", || {
        w.server.try_wait().unwrap()
    });
    w.fork_is_gone();
    w.cancelled_row(Duration::from_secs(1));
}

/// `session-bridge <args>` with an open stdin, on a state directory of its own.
fn command(dir: &Path, args: &[&str]) -> Command {
    let mut c = Command::new(env!("CARGO_BIN_EXE_session-bridge"));
    c.args(args)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .env("XDG_STATE_HOME", dir.join("state"));
    c
}

const LIST: [&str; 4] = ["call", "list_sessions", "--opencode-caller", "none"];

/// Wait until the process catches SIGTERM: before that the signal ends it by default.
fn wait_until_caught(child: &Child) {
    let status = format!("/proc/{}/status", child.id());
    wait_for(Duration::from_secs(10), "the signal handlers", || {
        let text = std::fs::read_to_string(&status).ok()?;
        let mask = text.lines().find_map(|l| l.strip_prefix("SigCgt:"))?;
        let mask = u64::from_str_radix(mask.trim(), 16).unwrap();
        (mask & (1 << (15 - 1)) != 0).then_some(())
    });
}

fn signalled(child: &Child, sig: nix::sys::signal::Signal) {
    nix::sys::signal::kill(nix::unistd::Pid::from_raw(child.id() as i32), sig).unwrap();
}

/// The exit code, or a kill and a panic when the process does not end in time.
fn exit_code(child: &mut Child) -> Option<i32> {
    let end = Instant::now() + Duration::from_secs(3);
    while Instant::now() < end {
        if let Some(status) = child.try_wait().unwrap() {
            return status.code();
        }
        std::thread::sleep(Duration::from_millis(20));
    }
    child.kill().unwrap();
    child.wait().unwrap();
    panic!("the process lives on after the signal");
}

/// The report of the signal cannot be written: that must not start a wait for stdin.
#[test]
fn a_signal_ends_a_command_that_reads_stdin_and_has_no_reader_on_stderr() {
    for args in [&["operator", "ask"][..], &LIST] {
        let dir = tempfile::tempdir().unwrap();
        let mut c = command(dir.path(), args)
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        let _stdin = c.stdin.take();
        drop(c.stderr.take());
        wait_until_caught(&c);
        signalled(&c, nix::sys::signal::Signal::SIGTERM);
        assert_eq!(exit_code(&mut c), Some(2), "{args:?}");
    }
}

#[test]
fn a_signal_ends_a_command_that_nobody_reads() {
    use std::os::fd::OwnedFd;
    let dir = tempfile::tempdir().unwrap();
    // A stdout that is full before the command starts, and a reader that never reads.
    let (mut full, _reader) = std::os::unix::net::UnixStream::pair().unwrap();
    full.set_nonblocking(true).unwrap();
    while full.write(&[b'x'; 4096]).is_ok() {}
    while full.write(b"x").is_ok() {}
    full.set_nonblocking(false).unwrap();
    let mut c = command(dir.path(), &LIST)
        .stdout(Stdio::from(OwnedFd::from(full)))
        .spawn()
        .unwrap();
    drop(c.stdin.take());
    // `write` is 1 on x86_64 and 64 on aarch64; the next field is the file descriptor.
    let tasks = format!("/proc/{}/task", c.id());
    wait_for(
        Duration::from_secs(20),
        "the blocked write to stdout",
        || {
            std::fs::read_dir(&tasks)
                .ok()?
                .flatten()
                .filter_map(|t| std::fs::read_to_string(t.path().join("syscall")).ok())
                .any(|s| s.starts_with("1 0x1 ") || s.starts_with("64 0x1 "))
                .then_some(())
        },
    );
    signalled(&c, nix::sys::signal::Signal::SIGTERM);
    assert_eq!(exit_code(&mut c), Some(2));
}

/// `nohup` starts a process with SIGHUP ignored.
#[test]
fn a_command_started_with_sighup_ignored_outlives_it() {
    use nix::sys::signal::Signal;
    let dir = tempfile::tempdir().unwrap();
    let mut c = Command::new("/bin/sh")
        .args(["-c", "trap '' HUP; exec \"$0\" operator ask"])
        .arg(env!("CARGO_BIN_EXE_session-bridge"))
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .env("XDG_STATE_HOME", dir.path().join("state"))
        .spawn()
        .unwrap();
    let _stdin = c.stdin.take();
    wait_until_caught(&c);
    signalled(&c, Signal::SIGHUP);
    std::thread::sleep(Duration::from_millis(500));
    assert!(c.try_wait().unwrap().is_none(), "SIGHUP ended it");
    signalled(&c, Signal::SIGTERM);
    assert_eq!(exit_code(&mut c), Some(2));
}

/// A Codex fork has a process group of its own, so nothing else ends it.
#[test]
fn a_server_stopped_by_a_signal_stops_a_codex_fork_and_logs_it() {
    use nix::sys::signal::{kill, Signal};
    let mut w = World::asking(Harness::Codex);
    kill(
        nix::unistd::Pid::from_raw(w.server.id() as i32),
        Signal::SIGTERM,
    )
    .unwrap();
    wait_for(Duration::from_secs(3), "the server to end", || {
        w.server.try_wait().unwrap()
    });
    w.fork_is_gone();
    w.cancelled_row(Duration::from_secs(1));
}

/// A server with one live OpenCode session, on the fake `opencode` CLI, and an ask to it.
struct OcWorld {
    dir: tempfile::TempDir,
    server: Child,
    stdin: Option<ChildStdin>,
    _stdout: BufReader<ChildStdout>,
}

impl Drop for OcWorld {
    fn drop(&mut self) {
        let _ = self.server.kill();
        let _ = self.server.wait();
    }
}

impl OcWorld {
    /// `listing_s`: how long the service takes to list its sessions, before any fork.
    fn asking(listing_s: u32) -> Self {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        std::fs::create_dir_all(root.join("xdg/opencode")).unwrap();
        std::fs::create_dir_all(root.join("state")).unwrap();
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_millis() as i64;
        let row = json!({
            "id": "ses_live1", "title": "t", "location": { "directory": root },
            "time": { "created": 1, "updated": now },
        });
        let reader = json!({ "data": { "id": "ses_fork", "agent": "session-bridge-reader" } });
        let script = json!({
            "GET /api/session?limit=100":
                { "out": json!({ "data": [row] }).to_string(), "sleep": listing_s },
            "GET /api/session/active": { "out": "{\"data\":{}}" },
            "GET /api/session/ses_live1": { "out": json!({ "data": row }).to_string() },
            "POST /api/session/ses_live1/fork": { "out": "{\"data\":{\"id\":\"ses_fork\"}}" },
            "POST /api/session/ses_fork/agent": { "out": "" },
            "GET /api/session/ses_fork": { "out": reader.to_string() },
            "POST /api/session/ses_fork/prompt": { "out": "{\"data\":{}}" },
            "POST /api/experimental/session/ses_fork/wait": { "out": "", "sleep": 30 },
            "POST /api/session/ses_fork/interrupt": { "out": "" },
            "DELETE /api/session/ses_fork": { "out": "" },
        });
        std::fs::write(root.join("state/script.json"), script.to_string()).unwrap();
        let fixture = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/fake-opencode.py");
        let bin = root.join("opencode");
        std::os::unix::fs::symlink(fixture, &bin).unwrap();
        let mut server = Command::new(env!("CARGO_BIN_EXE_session-bridge"))
            .arg("serve")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .env("SESSION_BRIDGE_OPENCODE_BIN", &bin)
            .env("XDG_DATA_HOME", root.join("xdg"))
            .env("XDG_STATE_HOME", root.join("sb-state"))
            .env("CODEX_HOME", root.join("no-codex"))
            .env_remove("CODEX_THREAD_ID")
            .env_remove("CLAUDE_CODE_SESSION_ID")
            .env_remove("ANTIGRAVITY_AGENT")
            .env_remove("ANTIGRAVITY_CONVERSATION_ID")
            .spawn()
            .unwrap();
        let data_dir = root.join("xdg/opencode").canonicalize().unwrap();
        let target = format!("opencode:{}:ses_live1", data_dir.display());
        let (stdin, stdout) = handshake_and_ask(&mut server, &target);
        OcWorld {
            dir,
            server,
            stdin: Some(stdin),
            _stdout: stdout,
        }
    }

    /// The API calls so far, one JSON array for each.
    fn api_calls(&self) -> String {
        std::fs::read_to_string(self.dir.path().join("state/argv.log")).unwrap_or_default()
    }

    fn wait_for_call(&self, call: &str) {
        wait_for(Duration::from_secs(20), call, || {
            self.api_calls().contains(call).then_some(())
        });
    }

    fn wait_for_end(&mut self) {
        wait_for(Duration::from_secs(15), "the server to end", || {
            self.server.try_wait().unwrap()
        });
    }
}

/// The service owns an OpenCode fork, so the server must ask it to stop and remove the fork.
#[test]
fn a_server_that_ends_removes_an_opencode_fork() {
    use nix::sys::signal::{kill, Signal};
    for by_signal in [true, false] {
        let mut w = OcWorld::asking(0);
        w.wait_for_call("ses_fork/wait");
        if by_signal {
            let pid = nix::unistd::Pid::from_raw(w.server.id() as i32);
            kill(pid, Signal::SIGTERM).unwrap();
        } else {
            drop(w.stdin.take());
        }
        w.wait_for_end();
        let calls = w.api_calls();
        assert!(calls.contains("ses_fork/interrupt"), "{by_signal}: {calls}");
        assert!(calls.contains("DELETE"), "{by_signal}: {calls}");
    }
}

#[test]
fn an_ask_cancelled_before_its_fork_starts_none() {
    let mut w = OcWorld::asking(2);
    w.wait_for_call("/api/session?limit=100");
    cancel(w.stdin.as_mut().unwrap());
    // The end of stdin lets the running call finish first, so the log is complete at the end.
    drop(w.stdin.take());
    w.wait_for_end();
    let calls = w.api_calls();
    assert!(!calls.contains("/fork"), "{calls}");
}
