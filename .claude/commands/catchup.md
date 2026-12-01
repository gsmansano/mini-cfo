---
description: Report where the project stands and propose the next 1-3 tasks (read-only)
allowed-tools: Read, Glob, Grep, Bash(git branch:*), Bash(git status:*)
---

Write nothing. Read these, in order:

1. `.docs/IN_DEVELOPMENT.md`
2. `CLAUDE.md`
3. The newest file in `.agents/logs/` (by date in the filename; ignore `log_template.md`)

Do not read `.docs/BACKLOG.md` or `.docs/DECISIONS.md` unless I ask.

Then report, in under 15 lines:

- **Where we are:** 2-3 sentences.
- **Goal:** this week's focus from IN_DEVELOPMENT.md ("In progress" and "Next up").
- **Known risks** that affect the next tasks ("Active risks").
- **Repo state:** run `git branch --show-current` and `git status --short`. Report branch and whether the tree is clean. Flag being on `main` with uncommitted changes, or any disagreement with IN_DEVELOPMENT.md or the latest log.
- **Proposed next 1-3 tasks**, taken from "Next up" (ignore anything under "Blocked"). Say which need a code change.

Then stop and wait for my choice.

<!-- TODO if the project has several repos: run the git commands per repo with `git -C <repo>`, report each separately, add the matching Bash(git -C <repo> ...) entries to allowed-tools, and never run git at the root. -->
