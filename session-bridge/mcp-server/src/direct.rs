//! Addressed notices: the notices one session id received through `post_notice(to=…)`.
//!
//! They are not broadcast and not filtered. A hook asks `take` for the notices addressed to the
//! session ids it knows, and gets text to print or nothing. Delivery is at most once per session
//! id: the direct cursor moves before the text is returned, so a failed cursor write delivers
//! nothing and the next trigger tries again.

use crate::cursor::{advance_direct, get_direct};
use crate::deliver::{direct_fit, render_direct_all, user_texts_direct, ANSWER_BYTES};
use crate::diag;
use crate::endpoints::Roots;
use crate::paths::is_safe_component;
use crate::store::{Notice, Store};
use std::path::Path;

/// Addressed notices delivered per session id in one call, oldest first. The rest wait.
pub const DIRECT_LIMIT: usize = 8;
/// Ends a text that could not hold every waiting message.
const MORE: &str = "More messages wait for you: they come at your next tool call or prompt.";

/// The text for the notices addressed to any of `ids` that this profile `me.0` has not been told
/// yet, or `None`. An id that is not a safe path component is skipped, and so is an id whose
/// store read or cursor write fails: its notices stay for the next call. Every id has its own
/// cursor file, so a session that changed its id (`/clear`) is read under both ids.
pub fn take(
    ids: &[&str],
    me: (&str, u32),
    roots: &Roots,
    state: &Path,
    store: &Store,
) -> Option<String> {
    take_with_line(ids, me, roots, state, store, ANSWER_BYTES).0
}

/// `take`, and with the text for the model the text for the user (`user_texts_direct`: title and body):
/// both `None` when nothing was addressed, both from the same notices. The model's text holds the
/// oldest notices that fit in `room` bytes, always at least one; the cursor moves only past those,
/// and the text says when more wait.
pub fn take_with_line(
    ids: &[&str],
    me: (&str, u32),
    roots: &Roots,
    state: &Path,
    store: &Store,
    room: usize,
) -> (Option<String>, Option<String>) {
    let mut left = room.saturating_sub(MORE.len() + 2);
    let mut more = false;
    let mut seen: Vec<&str> = Vec::new();
    let mut items: Vec<Notice> = Vec::new();
    for id in ids.iter().copied() {
        if seen.contains(&id) || !is_safe_component(id) {
            continue;
        }
        seen.push(id);
        // Read, then advance only if nobody else moved the cursor meanwhile; a lost race
        // re-reads, so a notice goes to one caller. After 3 lost races the notices wait.
        for _ in 0..3 {
            let after = get_direct(state, me.0, id);
            let mut found = match store.direct_after(id, after, DIRECT_LIMIT + 1) {
                Ok(found) => found,
                Err(e) => {
                    diag::note(&format!("direct: read notices for {id}: {e}"));
                    break;
                }
            };
            if found.is_empty() {
                break;
            }
            let waiting = found.len();
            found.truncate(DIRECT_LIMIT);
            let (mut fits, used) = direct_fit(roots, &found, me.1 != 0, left);
            if fits == 0 && items.is_empty() {
                fits = 1; // Too long for any answer: waiting would hold it back for ever.
            }
            found.truncate(fits);
            let Some(last) = found.last().map(|n| n.seq) else {
                more = true;
                break;
            };
            match advance_direct(state, me.0, id, after, last) {
                Ok(true) => {
                    more = more || fits < waiting;
                    left = left.saturating_sub(used);
                    items.extend(found);
                    break;
                }
                Ok(false) => continue,
                Err(e) => {
                    diag::note(&format!("direct: cursor for {id}: {e}"));
                    break;
                }
            }
        }
    }
    items.sort_by_key(|n| n.seq);
    // A Claude Code hook passes its own pid; the Codex, OpenCode and agy hooks pass pid 0, and
    // none of those has SendMessage, so they get the post_notice reply hint.
    (
        render_direct_all(roots, &items, me.1 != 0).map(|text| {
            if more {
                format!("{text}\n\n{MORE}")
            } else {
                text
            }
        }),
        user_texts_direct(roots, &items),
    )
}
