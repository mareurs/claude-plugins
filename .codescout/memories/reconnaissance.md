# Reconnaissance rules — claude-plugins

Recon lessons of this project, one short rule each. At most about 10; merge past that.

## Rules

- **R-1 — To find which file a live plugin hook runs, print `CLAUDE_PLUGIN_ROOT` from the hook; do not trust the install record.** The record can name a cache copy while the hook runs from the working tree (memory `plugin-load-channels`), and a session with a copied plugin keeps the path of the old version until `/reload-plugins` or a restart. Write one line from a hook that surely fires (for buddy, the top of `hooks/hook_dispatch.py`), read it back, and only then form a hypothesis.
