# Domain Glossary — buddy

- **Bodhisattva:** the companion figure in the statusline, one per user. It is not a specialist.
- **Form:** the body of the bodhisattva, for example `owl-of-clear-seeing`. `roll_form(user_id)` picks it from a hash, so the same user always gets the same form.
- **Hatching:** the first `/buddy:check` writes `identity.json` with a name and a personality. Before that, `load_identity()` returns a computed fallback with `hatched: False`.
- **Signals:** the counters in `state["signals"]` that the hooks write.
- **Mood:** the label that `derive_mood()` computes from the signals at each render. It is stored nowhere. The function returns 10 moods; the catalogs also hold `drifting` and `broken`, which no code returns.
- **Suggested specialist:** the second value of `derive_mood()`, shown as `<short name> nearby`. A suggestion only; the user decides.
- **Environment strip:** the first row of the figure. It changes with the mood (`data/environment.json`).
- **Specialist:** an expert persona that `/buddy:summon` loads. Summoned ones are in `state["active_specialists"]`. The statusline shows full labels for one or two of them and short role names for three or more.
- **Lens:** a required variant of a specialist, for example `data-leakage:llm`.
- **Advisor:** a second specialist that a `SKILL.md` declares. Only its Operating Principles, Heuristics and Self-Traps are loaded.
- **Fragment:** a shared text that goes into each summon payload. The default ones are `memory-protocol` and `gates`.
- **Channel:** a memory root, global or project. A **POV** is the directory of one specialist in it; `common` is for all.
- **Active plan (focus):** the plan or spec file that the session touched last, or the one that `/buddy:focus` set. An explicit one is not replaced by an automatic one. The statusline does not show it.
- **Composed mode:** `statusline-composed.sh` prints another statusline first, then the bodhisattva. Its switches are marker files in the profile (`README.md` § Statusline).
