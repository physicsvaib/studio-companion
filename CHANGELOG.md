# Changelog

## 0.11.7
- Added purpose-built testing (`detect_test_runner`, `run_tests`, `check_build`) and LSP (`read_range`, `find_references`, `get_definition`) tools.
- Capped `work_log.md` to a rolling window of the latest 8 concise 2-line entries.

## 0.11.6
- Added per-session `scratch_pad` snapshotting/restoration and warm-cache persistence across New Chat (`+`), with `/clear` resetting templates.
- Fixed mid-turn dangling `tool_calls`, abort-safe approvals, Harness stream events, and `preprocess.ts` intent gating.

## 0.11.5
- Added one-click Continue on `maxAgentSteps`, streaming terminal output with Stop button, subdirectory `cwd` guardrails, smart `@problems`/`@diff`/`@terminal` mentions, `Always Allow` command memory, per-turn checkpoint rollback, `verify_command`, `Ctrl+Alt+K` inline quick-edit, `fast_model` routing, and live `tok/s` telemetry.
