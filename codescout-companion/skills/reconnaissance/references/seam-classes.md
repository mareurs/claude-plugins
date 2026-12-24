# Reconnaissance — traps by what you are about to do

> **Load when:** your seam matches a heading below. Each trap was paid for in a real repository, and each one looks like success while it happens.
>
> **Put the check into the thing you deliver** (the brief, the ticket, the plan, the command) as its first step. A remark beside an unchanged command gets skipped.

## You are about to build a fix

- **"Just pin X", "enable X", "add a cache for X" claims that X is not done yet.** Read the call site first, and write that into the brief: *report the current value; if X is already set, stop and report, because the cause is elsewhere.* "Never do X" is the same claim in reverse; it can rule out the one-line repair that the code already ships.
- **A fix that names a population claims that the population is not empty.** "Drop the rows that are X", "dedup the 24 copies": step 0 of the plan is a count of the rows that match, before any code. With zero matches the fix compiles, its test passes and the report does not change. A `doctor` fix for "rows under a different root" would have moved 0 of 401 rows.
- **A filed root cause is a hypothesis, your own included.** The symptom was observed; the cause was usually inferred. Run the one check that could refute it before you write code, and tell the subagent to stop if the check does not confirm it. When the cause names two functions, read the layer between them.
- **One broken instance is a sample.** Run the same check over the whole set (all files, all call sites, all tenants) before you choose the fix, and list that sweep as step 1 of the ticket. A sweep over sibling workbooks took 30 seconds and found two more defects, one of them a client's answer that had been stored as "empty" for three weeks.

## You are about to remove something

- **A test that calls the removed code is not always a test of that code.** It may call it only to set up data, and then check something that stays. Before you delete or approve the deletion of a test, name what it asserts, and move each one with a living subject to another setup. The tests that are left cannot show the gap. In one review, half of the sampled tests that went with a removed writer were the only cover of code that stayed.
- **Search the whole tree for its name and for the values that it wrote** (kinds, tags, settings, routes). State in the brief what happens to each reader and to the rows and settings that are already stored; do not leave that to the subagent. A search with no hits counts only when the same search finds a case that you know exists.

## You are about to repeat a reason or a remainder

- **A reason for not doing the work is a claim, and nobody audits it.** "38 call sites", "needs a schema change", "cannot reproduce": count again, read the code behind it, and give the check a small time box before you defer again. Nine such reasons were measured and all nine were inflated; one "schema change plus back-fill" was one field and thirteen entries.
- **Count a remainder before you explain it.** "The other 44 are mostly tables, so Y cannot help" is a guess that then scopes the next weeks. Tally the remainder by kind first, and rule nothing out until then.

## You are about to trust a check

- **A check that reads where the writer wrote cannot fail.** A release script that writes a version and then compares that same record proves nothing. The same holds for a loop over the collection that the defect empties, and for a ratio with the moved quantity on both sides. Read the consumer's copy, or count the whole set by another path.
- **A tool that writes inside the tree it measures becomes part of its subject.** When the output path is under the measured root, exclude it or move it, in the command itself. A profiler that wrote its JSON into the repository inflated the vocabulary 6.2 times.
- **Absence in a side worktree or an old branch is not absence.** Name the ref in the brief and in the report, and run `git rev-list --count <ref>..<main branch>` before "X does not exist" becomes a finding or a message to somebody.
- **A viewer is not the file.** When an exact-match edit fails on text that you can see, the display shortened or folded it. Read the raw line (`sed -n '<N>p' <file> | cat -A`) before you suspect the file.

## Reminders

You know these. They were missed in the middle of long tasks, so check them once at the moment they name:

- Before you cite a green run: read the skipped and deselected counts.
- Before you believe a diagnostic, or run its `--apply`: read which store or path it loaded.
- Before you say that a change is live: the process started after the build, and the cache holds the new copy.
- Before you judge a test by a mutation: assert that the mutation changed the file.
- Before you print a rendered config: render only the file that you changed, or the secrets land in the transcript.

**When the check is already sufficient, say yes and go on.** Red before, green after, the full suite ran: no trap here asks for one more check.
