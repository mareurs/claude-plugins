//! Antigravity CLI (`agy`) hook normalization into the shared notice channel.
//!
//! `agy` invokes `session-bridge hook <event> --harness agy` with camelCase JSON on stdin
//! (`conversationId`, `cwd`, `workspacePaths`, `transcriptPath`, `hookEventName`) and expects
//! a JSON object on stdout (`{}` for no-op, `{"injectSteps": [{"systemMessage": ...}]}`, or for
//! `stop` `{"decision": "continue", "reason": ...}`).
use crate::{
    agy::{discover_agy, AgyEndpoint},
    agy_send::ask_to_arm,
    codex::is_thread_id,
    endpoints::Roots,
    hook::{on_trigger, session_start, HookInput},
    store::Store,
};
use std::path::{Path, PathBuf};

/// Why agy repo-broadcast notices are delivered without a relevance verdict from a model.
pub const UNFILTERED_REASON: &str = "agy receiver: no isolated relevance filter";

/// Format injected context as an Antigravity `SessionStart` / `PreInvocation` hook payload.
/// Only `systemMessage` text: agy rejects a string `metadata.user_markdown` ("type mismatch:
/// cannot convert string to message", measured 2026-12-07) and drops the whole injection.
pub fn emit(context: &str) -> String {
    serde_json::json!({
        "injectSteps": [{ "systemMessage": { "systemMessage": context } }]
    })
    .to_string()
}

/// Normalize an `agy` camelCase hook payload into the shared `HookInput`.
pub fn normalize(raw: &str) -> Option<HookInput> {
    let value: serde_json::Value = serde_json::from_str(raw).ok()?;
    let obj = value.as_object()?;
    if obj
        .get("agentId")
        .or_else(|| obj.get("agent_id"))
        .is_some_and(|v| !v.is_null())
    {
        return None;
    }
    let session_id = obj
        .get("conversationId")
        .or_else(|| obj.get("session_id"))
        .and_then(|v| v.as_str())?
        .to_owned();
    if !is_thread_id(&session_id) {
        return None;
    }
    let cwd = obj
        .get("cwd")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .or_else(|| {
            obj.get("workspacePaths")
                .and_then(|v| v.as_array())
                .and_then(|a| a.first())
                .and_then(|v| v.as_str())
                .filter(|s| !s.is_empty())
        })
        .unwrap_or("")
        .to_owned();
    let transcript_path = obj
        .get("transcriptPath")
        .or_else(|| obj.get("transcript_path"))
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(str::to_owned);
    let hook_event_name = obj
        .get("hookEventName")
        .or_else(|| obj.get("hook_event_name"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_owned();
    Some(HookInput {
        session_id,
        transcript_path,
        cwd,
        source: None,
        agent_id: None,
        hook_event_name,
        tool_name: None,
        tool_input: None,
    })
}

#[allow(clippy::too_many_arguments)]
pub fn handle(
    event: &str,
    input: &HookInput,
    target: &AgyEndpoint,
    roots: &Roots,
    state: &Path,
    store: &Store,
    now: i64,
    spawn: &dyn Fn(&str, u32) -> Option<u32>,
) -> Option<String> {
    notices(event, input, target, roots, state, store, now, spawn).map(|text| emit(&text))
}

/// The `Stop` hook: keep an interactive conversation going for one step, to start `agy-wait`, when
/// none runs. agy sets `continuationActive` on the stop that follows, so one turn is asked once.
/// Any other end than a finished answer (canceled, an error, a limit) is left alone.
pub fn stop(
    raw: &str,
    target: &AgyEndpoint,
    roots: &Roots,
    state: &Path,
    now: i64,
) -> Option<String> {
    let value: serde_json::Value = serde_json::from_str(raw).ok()?;
    if value["terminationReason"] != "NO_TOOL_CALL" || value["continuationActive"] == true {
        return None;
    }
    let reason = ask_to_arm(target, roots, state, now)?;
    Some(serde_json::json!({"decision": "continue", "reason": reason}).to_string())
}

/// The notice text of one hook event, or `None`.
#[allow(clippy::too_many_arguments)]
fn notices(
    event: &str,
    input: &HookInput,
    target: &AgyEndpoint,
    roots: &Roots,
    state: &Path,
    store: &Store,
    now: i64,
    spawn: &dyn Fn(&str, u32) -> Option<u32>,
) -> Option<String> {
    if input.agent_id.is_some() || input.session_id != target.session_id {
        return None;
    }
    let mut normalized = input.clone();
    if normalized.cwd.is_empty() {
        normalized.cwd = target.cwd.to_string_lossy().into_owned();
    }
    if !Path::new(&normalized.cwd).is_absolute() {
        return None;
    }
    let profile = target.storage_profile();
    match event {
        "session-start" => session_start(&normalized, (&profile, 0), roots, state, store),
        "prompt" | "pre-invocation" => {
            on_trigger(&normalized, (&profile, 0), roots, state, store, now, spawn)
        }
        _ => None,
    }
}

/// Launch the detached `agy-filter` worker for `profile`.
pub fn spawn_filter(profile: &str, _pid: u32) -> Option<u32> {
    crate::hook::spawn_detached(
        &std::env::current_exe().ok()?,
        &["agy-filter", "--profile", profile],
    )
}

/// Turn every pending notice of `profile` into a relevant verdict carrying `UNFILTERED_REASON`,
/// then clear `worker_pid`.
pub fn settle_pending(state: &Path, profile: &str) {
    let path = crate::state::endpoint_path(state, profile, 0);
    let mut left = crate::state::read_locked(&path).pending.len();
    while left > 0 {
        crate::filter::drain_unfiltered(state, profile, 0, UNFILTERED_REASON);
        let now = crate::state::read_locked(&path).pending.len();
        if now >= left {
            break;
        }
        left = now;
    }
    crate::filter::clear_worker_pid(state, profile, 0);
}

fn data_dir_matches(endpoint: &AgyEndpoint, expected: &Path) -> bool {
    if endpoint.data_dir == expected {
        return true;
    }
    let ec =
        std::fs::canonicalize(&endpoint.data_dir).unwrap_or_else(|_| endpoint.data_dir.clone());
    let xc = std::fs::canonicalize(expected).unwrap_or_else(|_| expected.to_path_buf());
    ec == xc
}

pub fn output(
    raw: &str,
    event: &str,
    roots: &Roots,
    state: &Path,
    store: &Store,
) -> Option<String> {
    if std::env::var("SESSION_BRIDGE_CHILD").ok().as_deref() == Some("1") {
        return Some("{}".into());
    }
    let Some(input) = normalize(raw) else {
        return Some("{}".into());
    };
    let expected_dir = std::env::var("ANTIGRAVITY_APP_DATA_DIR")
        .ok()
        .filter(|s| !s.is_empty())
        .map(PathBuf::from);
    let found: Vec<_> = discover_agy(roots)
        .into_iter()
        .filter(|e| {
            e.session_id == input.session_id
                && expected_dir.as_ref().is_none_or(|d| data_dir_matches(e, d))
        })
        .collect();
    let [target] = found.as_slice() else {
        return Some("{}".into());
    };
    if event == "stop" {
        let out = stop(raw, target, roots, state, crate::hook::now_ms());
        return Some(out.unwrap_or_else(|| "{}".into()));
    }
    Some(
        handle(
            event,
            &input,
            target,
            roots,
            state,
            store,
            crate::hook::now_ms(),
            &spawn_filter,
        )
        .unwrap_or_else(|| "{}".into()),
    )
}
