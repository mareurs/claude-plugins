# D9 defer-vs-refresh

Read this before any D9 refresh: when an augmentation may be regenerated, and when the finding goes to the owner.

**D9 defer-vs-refresh — default to defer.** Before a D9 refresh, read the augmentation's own
prompt. Auto-refresh **only** when it describes a mechanical, gather-driven body ("summarize
recent commits", a status rollup) that you can regenerate from the gathered context without
domain judgment. If the prompt is append-only or domain-expert (invariants, decisions,
judgment-authored lessons, e.g. an `SI-N` solving-invariants registry), or you are unsure,
**defer to the owner**: record the finding, do NOT synthesize entries, and do NOT reset the
staleness clock (it should resurface next sweep). Fabricating into a domain registry is the
worst outcome; deferring a mechanical one only costs a re-run.
