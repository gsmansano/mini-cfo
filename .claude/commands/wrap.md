---
description: Write the session log entry and update IN_DEVELOPMENT.md, BACKLOG.md and the decision docs; the owner reviews in the IDE
---

Save directly; the owner reviews the files in the IDE and asks for a revert if needed.

1. Gather what happened this session: the conversation, plus `git branch --show-current`, `git status --short` and `git log --oneline -10`. In the log entry, list files modified and the commit(s).
2. Write a **new** log entry using `.agents/logs/log_template.md`, named `.agents/logs/YYYY-MM-DD.md`. If that file already exists, use `YYYY-MM-DD-2.md` (then `-3`, and so on). The new entry covers only what happened since the previous entry of that day. Never edit an existing log entry.
3. Update `.docs/IN_DEVELOPMENT.md`: refresh "In progress", "Next up", "Blocked", "Done recently", "Repo state" and "Active risks". Keep everything the owner hasn't told you as TBD.
4. If tasks were finished, move their lines in `.docs/BACKLOG.md` to the DONE section with the date (never delete them). If new tasks were found, add them with a score (1 Critical, 2 Urgent, 3 Important, 4 Later); items scored 1-2 also go in the board at the top. If a project-wide decision was made, add an entry to `.docs/DECISIONS.md` (and update `.docs/ARCHITECTURE.md` if a rule changed).
5. After saving, reply with a short list of the files written or changed (paths only, one line each) and anything left as TBD. Do not paste the contents back.

Never include secrets, tokens, `.env` values or real personal data in any file.

<!-- TODO if the project has several repos: gather git state per repo with `git -C <repo>`, list files and commits per repo in the log, and never run git at the root. -->
