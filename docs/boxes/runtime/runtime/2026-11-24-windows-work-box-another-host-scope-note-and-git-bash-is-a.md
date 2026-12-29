---
kind: entry
status: open
title: 'Windows work box (another host): Git Bash is a per-user install'
created: 2026-11-24
entry_kind: measurement
log:
- '2026-11-24 open created codescout:9b880af2-23db-4b95-9e16-ebb0c6f8d466'
- '2026-12-29 edited:title codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
status_since: 2026-11-24
topics:
- machine-windows
---

**Host:** the Windows work box, not a Linux workstation.

- **Git Bash is installed**, but not at the usual `C:\Program Files\Git`: it's a
  per-user install at `%LOCALAPPDATA%\Programs\Git\bin\bash.exe` (also
  `...\usr\bin\bash.exe`). The bare `bash` on PATH resolves to Windows' WSL
  launcher stub instead, which fails (`WSL ... Relay ... execvpe failed`) —
  this machine's WSL previously had no Linux distro installed (only a stopped
  `docker-desktop` entry); an Ubuntu distro has since been added. Invoke Git
  Bash by full path, don't rely on bare `bash`/`bash.exe` resolving correctly
  in a plain PowerShell terminal.

**Valid:** dated 2026-08-05
