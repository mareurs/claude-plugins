# Route findings before retiring the source

Use this when an archive, distill or migration surfaces a real finding. The owner is the repository
that can fix the cause. Establish it from the affected code, guide or policy, then confirm the
owner checkout with `git -C "$owner" rev-parse --show-toplevel`. Use that absolute root for every
owner-side command. Read the current evidence before treating an old report as actionable.

1. **Find the destination.** Read `codescout box --project "$owner" --json` and the owner's
   bug collection readme. Set `bug_box` to its full `<box>/<collection>` key. Search by a
   distinctive symptom or component name before filing. Read candidate entries to confirm their
   cause and status. Reuse an existing entry when it already tracks the same actionable finding.
   A failed or partial search leaves duplicate status unknown. If the owner uses issue files,
   search its documented bug directory and use its template.

   ```bash
   codescout box --project "$owner" --json "$bug_box" find "$query" --all
   ```

2. **Get the owner-side write approved.** On the source's approval screen show the source path and
   record token, owner checkout, destination, duplicate-search result and proposed write.
   Approval to archive or migrate the source covers that source. A write in a different repository
   needs approval for the named owner and write. If the owner is unclear, unavailable or outside
   the approved scope, tell the operator in one line and leave the source active. Ask which
   owner or handoff they approve when the scope is undecided. A source-only instruction means
   defer the unresolved source and continue other approved files.

3. **File where the owner reads it.** After approval, include the source repository and the
   source-relative path and record token, plus a verified commit anchor when available. Set the
   fields the owner collection declares. For the standard `issues` template, set `severity` to
   `low`, `medium` or `high`. The body file is a draft with the evidence and origin citation.

   ```bash
   codescout box --project "$owner" "$bug_box" add --title "$title" --severity "$severity" --text body "$body_file"
   ```

   A note about the skill itself goes to `quality/frictions` of the `claude-plugins` checkout, by
   the same search and the same approval. Name the source repository in it only when the operator
   agrees: that repository is published. With no checkout, give the same arguments to
   `codescout box scratch add`.

   ```bash
   codescout box --project "$owner" quality/frictions add --kind friction --severity low --title "tracker-hygiene: <one line>" --text body - <<'EOF'
   <the detector, what it did or missed, the operator's reason, the change you propose>
   EOF
   ```

   For an owner with flat issues, follow its issue-file conventions. Verify the saved entry in the
   owner checkout and satisfy that repository's commit rule. Record the owner and entry key or path
   in the archive or migration review. Advance the source when every actionable finding has a
   verified destination. If filing fails or is deferred, leave the source active and name the
   blocker in the sweep or migration review.
