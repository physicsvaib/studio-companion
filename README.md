# Studio Companion (v0.6.0)

A local LM Studio wrapper and coding agent for VS Code, featuring **Express Mode** for small-context local models.

## What's New in v0.6.0

- **Express Mode (`Ask | Agent | Auto | Express`):**
  1. **Planner + Pre-flight Check:** Reads the model's real `context_length` from LM Studio, breaks the request into modular single-window tasks (or asks you to split it if too large), and writes `.studio_companion/scratch_pad/` (`goal.md`, `user_given_context.md`, `handoff.md`, `extracted_entities.md`, `relations.md`, `problem_faced.md`).
  2. **Clear & Confirm:** Clears chat context immediately and shows what you'll be able to do + the task checklist for review/refinement.
  3. **Stateless Worker Loop:** Clears context before every task, feeding each worker only the thin slice (`goal.md` + `user_given_context.md` + current task).
  4. **3-Retry Escalation:** Logs failures and fixes in `problem_faced.md`, retries up to 3 times with fresh context, and escalates to you only if unexpected errors persist.

## Build & Package VSIX

```bash
npm install
npm run typecheck
npm run package
code --install-extension studio-companion-0.6.0.vsix
```
