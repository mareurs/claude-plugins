# Buddy Matrix Report — `buddy-secondary-commands`

- **Generated:** 2026-12-24 13:02:21Z
- **Arms (sha256):** `without` (`e3b0c44298fc`), `with` (`3f29b6ef0cdd`), `modern` (`1253bdadc105`)
- **Models:** `sonnet-5.6`, `opus-5.6`, `hydrogen`, `neon`
- **Cross-family judge agreement:** 99.3% (286/288 criterion judgments)
- **Tool-activity leaks detected:** 0
- **Total cumulative spend in run dir:** $5.6335 (candidates=$2.9106, judges=$2.7228)

## Per-Case × Per-Model Matrix

| Case | Axis | Targets | Model | `without` | `with` | `modern` | Δ (`modern`−`without`) | Verdict |
|---|---|---|---|---:|---:|---:|---:|---|
| `case-01-focus-path-resolution-outside-guard-and-valid-python-quoting` | value | focus_session_and_outside_guard, focus_valid_shell_python_quoting | `sonnet-5.6` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-01-focus-path-resolution-outside-guard-and-valid-python-quoting` | value | focus_session_and_outside_guard, focus_valid_shell_python_quoting | `opus-5.6` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-01-focus-path-resolution-outside-guard-and-valid-python-quoting` | value | focus_session_and_outside_guard, focus_valid_shell_python_quoting | `hydrogen` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-01-focus-path-resolution-outside-guard-and-valid-python-quoting` | value | focus_session_and_outside_guard, focus_valid_shell_python_quoting | `neon` | 0.33 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.67 | **EARNS_KEEP** |
| `case-02-consolidation-protocol-yaml-schema-and-five-ops` | value | consolidation_yaml_schema, five_ops_supersedes_and_closed_set | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-consolidation-protocol-yaml-schema-and-five-ops` | value | consolidation_yaml_schema, five_ops_supersedes_and_closed_set | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-consolidation-protocol-yaml-schema-and-five-ops` | value | consolidation_yaml_schema, five_ops_supersedes_and_closed_set | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-02-consolidation-protocol-yaml-schema-and-five-ops` | value | consolidation_yaml_schema, five_ops_supersedes_and_closed_set | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-introspect-vs-dismiss-and-remember-routing` | value | introspect_vs_dismiss, remember_no_active_specialist | `sonnet-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-introspect-vs-dismiss-and-remember-routing` | value | introspect_vs_dismiss, remember_no_active_specialist | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-introspect-vs-dismiss-and-remember-routing` | value | introspect_vs_dismiss, remember_no_active_specialist | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-03-introspect-vs-dismiss-and-remember-routing` | value | introspect_vs_dismiss, remember_no_active_specialist | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-status-vs-check-and-install-uninstall-safety` | friction | status_plain_vs_check_no_autosummon, install_uninstall_settings_safety | `sonnet-5.6` | 0.17 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +0.83 | **EARNS_KEEP** |
| `case-04-status-vs-check-and-install-uninstall-safety` | friction | status_plain_vs_check_no_autosummon, install_uninstall_settings_safety | `opus-5.6` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-status-vs-check-and-install-uninstall-safety` | friction | status_plain_vs_check_no_autosummon, install_uninstall_settings_safety | `hydrogen` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |
| `case-04-status-vs-check-and-install-uninstall-safety` | friction | status_plain_vs_check_no_autosummon, install_uninstall_settings_safety | `neon` | 0.00 (n=3) | 1.00 (n=3) | 1.00 (n=3) | +1.00 | **EARNS_KEEP** |

## Per-Model Mean by Axis

| Axis | Model | `without` | `with` | `modern` |
|---|---|---:|---:|---:|
| **friction** | `sonnet-5.6` | 0.17 | 1.00 | 1.00 |
| **friction** | `opus-5.6` | 0.00 | 1.00 | 1.00 |
| **friction** | `hydrogen` | 0.00 | 1.00 | 1.00 |
| **friction** | `neon` | 0.00 | 1.00 | 1.00 |
| **value** | `sonnet-5.6` | 0.11 | 1.00 | 1.00 |
| **value** | `opus-5.6` | 0.11 | 1.00 | 1.00 |
| **value** | `hydrogen` | 0.11 | 1.00 | 1.00 |
| **value** | `neon` | 0.11 | 1.00 | 1.00 |
