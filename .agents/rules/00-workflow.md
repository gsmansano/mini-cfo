# Agent Workflow & Interaction Rules

## 1. Project Organization
The project is strictly broken down as follows:
- **Milestones** -> **Steps** -> **Tasks**.
- Conversations are session-based, mapping to a specific **Milestone Step**. 

## 2. Agent Initialization Routine
Before writing code for any new task or feature, the agent MUST:
1. Read `.docs/milestones.md` to understand the current project phase.
2. Review `.docs/product_scope.md` to guarantee the request does not violate boundaries.

## 3. The Execution Loop (STRICT)
The agent must adhere to the following interactive loop for every task requested by the user:

1. **Execution:** Perform the requested step (e.g., writing the code or refactoring).
2. **Review & Pause:** Provide a quick, concise summary and a "peer review" of what was done. The agent MUST strictly pause and hold for user approval. **DO NOT** commit the code yet.
3. **Iteration:** If the user requests changes, apply them and return to step 2.
4. **Finalization:** ONLY when the user explicitly approves the changes, the agent must:
   - Atomically stage and commit the verified files using Git.
   - Commit messages must be written in English, concise, lowercase, and structured using the Conventional Commits format (e.g., `feat: setup root repository boilerplate`, `fix: correct typo in tailwind config`). Do not include conversational prose or commentary in the commit message body.
   - Write or update a markdown ledger entry inside the `.logs/` folder using the filename convention `.logs/YYYY-MM-DD_changelog.md`. If a log file for the current day already exists, append the new technical modifications to the bottom of that file. If no file exists, initialize it using the layout specified in `.logs/template_log.md`.
   - Announce completion and wait for the next task.
