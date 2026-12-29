---
kind: entry
status: dropped
title: 'session-bridge: post_notice(to=<OpenCode>) is still refused; OpenCode is not installed here, so it cannot be tested live'
closed: 2026-12-29
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:f42df70a-0593-4712-9136-c96c5b3e4928'
- '2026-12-29 open -> dropped codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

post_notice(to=) refuses an OpenCode target and names send_message, which works. The OpenCode hook reads no addressed notices, so a notice held back by the wake cap would have no way in: that needs `take` in opencode_hook.rs first. Since 14e3d8fc the reply hint of a message from an OpenCode session names send_message.

**Promoted from:** scratch box of session 2883ec2a-3bbf-49e8-af65-5f1551f4196e, entry 2026-12-25-session-bridge-post-notice-to-opencode-is-still-refused (moved by the root view of session f42df70a-0593-4712-9136-c96c5b3e4928)

## Closed

The refusal stays. The tool description says up front that an OpenCode session takes `send_message`, and the refusal names it. No transcript of any profile holds that refusal (searched 2026-12-29). Delivery would need a second way past the wake plafond, for a case that nobody met. OpenCode 2.6.7 is installed on the desktop workstation, so a live test is possible there when the case comes up.
