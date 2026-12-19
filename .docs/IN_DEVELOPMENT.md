# In development

Updated: 2026-12-18. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (Stage F: 18 done, 22 set up on the PC and waiting only for a second keep-alive day; 21 only lacks the phone check; 19 and 20 leftovers, 23, the dry run 17 on the live app, then 24). Owner's order now: merge PR #9, then the live seed (23); close 22 after the second keep-alive day. Backlog: `BACKLOG.md` (read only when asked).

## In progress
- PR #9 (`feat/personal-spending`, pushed): the "Pessoal" group and dashboard switch, the category seed, and the earlier UX commits ("Repete" preview, plain words, README). Owner merges once CI passes; no migration, so Deploy runs through.
- ROADMAP 23, the live seed (after the deploy, each live write with the owner's OK): the clinic (owner login for the clinic owner, one staff login per receptionist, `make categories` with `~/ellie-onboarding/clinic.json`), a demo business for teaching (owner and staff logins, `make demo-seed`), the owner's father's business (blank, owner and staff logins, `make categories` with `scripts/categories/starter.json`), and "Teste" (a staff login, `ensure-personal`). The owner runs `add-user` in their own terminal. TBD with the owner: the business names, the number of receptionists and the usernames.
- ROADMAP 22: left, by the owner: a second keep-alive day (Cloudflare "Cron events", after 09:00 Brasília on 2026-12-19); then 22 is done. The first scheduled backup runs Monday 2026-12-21 at 12:00.

## Next up (max 3)
- Owner: merge PR #9, then step 23's live runs in the order above, then a login check per business (each sees only its own data).
- The clinic's trial week: the clinic owner uses the app next to her spreadsheets and gives feedback; the father tries his blank business. Trial data may be wiped afterwards (BACKLOG TRIAL-01).
- TBD with the owner: the database tests against a throwaway Supabase (20), the phone check (21), the dry run 17 on the live app, then 24; later the ⓘ help (POL-06) and "Como funciona" (HELP-01).

## Blocked
- None.

## Done recently
- 2026-12-18: "Pessoal" for personal spending (`cc2c814`, `cb95eb0`): a fixed expense group (no rename, delete or crossing), no mixed entries, "Esconder gastos pessoais" on the Painel, a "Pessoal" tag in the history, `manage_users.py ensure-personal`; screens checked by the owner. Branch renamed to `feat/personal-spending`; PR #9 opened.
- 2026-12-18: category seed from a JSON file (`3ffd70e`, `make categories`, dry run by default) with a generic starter set; the clinic's draft lives outside the repo.
- 2026-12-18: README brought up to date (`0f9008c`): the weekly backup task, checks, live stack.
- 2026-12-18: PC backup set up; restore test passed; Windows task "Ellie backup" weekly on Monday at 12:00.
- 2026-12-18: plain-words pass (COPY-01, `fb111f1`) and the "Repete" live preview (`2e49be3`).
- 2026-12-17: PR #8 squash-merged (`d25d937`) and deployed: keep-alive cron, backup and restore-test scripts, demo seed for any demo business, TZ-01 and TZ-02.

## Repo state
- `main` at `d25d937` (PR #8 squash-merged 2026-12-17). Working branch `feat/personal-spending` (renamed from `feat/bill-ux`), pushed, PR #9 open: from `a4c0918` (wrap docs) to `cb95eb0`, plus this wrap's docs commit.
- Live: Worker `ellie` on its `workers.dev` address (GitHub variable `APP_URL`), deployed from `main` (last on 2026-12-17 at 21:32 Brasília, daily cron at 12:00 UTC); Supabase project in São Paulo with all 14 migrations. It holds only the demo business "Teste" (one owner login `teste`, no staff, no "Pessoal" group yet). Worker secrets: `SESSION_SECRET`, `KEEPALIVE_BUSINESS_ID`, `KEEPALIVE_USER_ID`.
- `main` protected by the ruleset "Protect main" (PR required, checks "Tests, builds and lint" and "Database tests", linear history). Check it with `gh api repos/{owner}/{repo}/rulesets`.
- Local database in an anonymous Docker volume (BACKLOG DEV-06); root-owned files in `frontend/.next` can break the frontend build (DEV-07). The local dev business now has the "Pessoal" group and fresh demo data.
- Checks on 2026-12-18: backend tests 251, frontend 290, database tests 132 of 132, backend build, frontend typecheck and lint. The frontend `next build` was not run locally (CI runs it).
- Latest log: `.agents/logs/2026-12-18-4.md`.

## Active risks
- Until PR #9 is deployed, the live app has no "Pessoal" lock: seed nothing for real use before the deploy.
- Backups stay weekly during the trial (owner, 2026-12-18) and run only when the PC is on; a week of the clinic's trial entries could be lost. Switch to daily before the clinic relies on the app (BACKLOG BKP-02).
- Real data arrives with the trial: receptionists may type customers' names in descriptions. It is the clinic's own data, but it is real personal data on Supabase and in the backups; never copy it into logs, docs or chat.
- Wiping a trial business needs a superuser script (deletes in the app are soft); old backups keep the data until they rotate out (BACKLOG TRIAL-01).
- "Pessoal" is found by name: a business that lacks the group gets no personal split until `ensure-personal` or an owner login creates it.
- Tests that depend on the clock can fail in CI after 21:00 Brasília (TZ-02); SQL that turns a timestamp into a date must use `APP_TIME_ZONE`.
- Backups live only on the developer's PC; copy them off now and then and keep the GPG private key apart (BACKLOG BKP-01).
- The daily keep-alive adds about 365 R$ 1,00 sales a year to "Teste" (BACKLOG KEEP-01).
- The site is public on `workers.dev`; only the login protects it.
- Schema changes are manual: a merge with a new migration stops the deploy until the owner pushes it and re-runs Deploy.
- The Cloudflare token has more Workers permissions than the deploy needs (BACKLOG DEP-01).
- Local Docker runs Postgres 15 while Supabase and CI run 17 (BACKLOG DEV-08).
- The "Repete" preview copies the backend's date rule (`occurrenceDate`); a change to one must change the other.
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
- Open-ended recurring entries are topped up only when the owner opens a screen.
- Unique category and group names rely on `app.normalize_name` over `unaccent`; an extension upgrade may need a `REINDEX`.
