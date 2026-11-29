# The supersedes edge (D2/D5)

Read this when a tracker is terminal because a successor replaced it: the edge direction is the trap.

**`supersedes` is an edge, not a status (D2/D5).** When a tracker is terminal
because a *successor* replaced it, do NOT `doc(update,
patch={status:"superseded"})`. Create the edge — `doc(action="link",
src_id=<successor>, dst_id=<old>, rel="supersedes")` — which flips the old
tracker's status to `superseded` **and** emits the event; a bare status patch
leaves the graph and event log wrong.

> **The direction is the trap, and this page had it backwards until 2026-09-14.**
> Read the edge as a sentence: **src supersedes dst**, so the DST is the one that
> gets marked `superseded`. `link.rs` takes `previous_status` from `dst` and its
> test `supersedes_transitions_dst_status` asserts `dst` becomes `superseded`.
> The earlier form here said `src_id=<old>, dst_id=<successor>` — which marks the
> SUCCESSOR superseded, the exact inverse of the intent, and does it silently:
> the call returns `ok` and reports the transition it caused, so the only way to
> notice is to read that field. Measured live that day on two codescout bug
> records, following this page verbatim. No successor → a plain `status: archived`
patch. Genuinely forked with no clear canonical → a D5 judgment, not an archive.
