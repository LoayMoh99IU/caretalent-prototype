# AGENTS.md: rules for coding agents in the CareTalent AI repo

These rules are not optional. If a task conflicts with them, stop and ask Loay.

## 1. Read first, every task

1. Read `design.md` and `plan.md` in full before changing anything. Read `product-brief.md` and `discovery-log.md` when a task touches scope, metrics or users.
2. Restate in your first message: the milestone (plan.md §2.4), the acceptance checks you'll meet, the files you expect to change, and the tests you'll run.
3. If design.md, plan.md and the task disagree, stop and name the conflict. Don't pick one yourself.

## 2. Scope

1. Work only on the **approved phase**. Today that is **P0 Validate: no product code**. P1 and P2 start only after the Jan 12 build decision, which Loay will record in plan.md.
2. Build only what plan.md §2.1 lists for the current phase. Flagged-off features (§2.2) stay off; turning one on needs Loay's approval.
3. Never build anything in plan.md §2.3 Exclusions: no AI scoring, ranking or rejecting of candidates, no candidate data sent to AI, no marketing or ad trackers on applicant pages.
4. Anything marked **TBD** stays TBD. Ask; don't invent a value, a name, a price, a hostname or a legal text.

## 3. Changes

1. Small, reversible commits on short branches (`feat/…`, `fix/…`, `chore/…`), one issue per branch.
2. Database migrations are forward-only and follow expand → migrate → contract. No drop or rename without a separate approved release.
3. Don't reformat or refactor code outside the task.

## 4. Dependencies and claims

1. Add no package that isn't in plan.md §3.2 without Loay's approval. Name the package, its purpose and an alternative when you ask.
2. Never say a feature works unless a test or a run you did shows it. Write "not run" or "unverified" otherwise.
3. Never invent an API, a library function or a config option. Check the installed version's docs or source.

## 5. Secrets

1. Never put the service-role key, `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, `TOKEN_PEPPER` or a database URL in client code, in `NEXT_PUBLIC_*` variables, in logs, in tests or in Git.
2. Server-only code lives under `lib/server/` and imports `server-only`. The service-role client exists only in `lib/server/supabase-admin.ts`.
3. `.env.example` holds names only. If you find a secret in the repo or history, stop and tell Loay.
4. Never ask a person to paste a password or key into a chat, issue or pull request.

## 6. Security on every sensitive action

1. Every server action and route handler that reads or writes employer or applicant data calls `requireUser()`, then `requireOrgRole()`, then parses input with zod, on the server, before anything else. Client checks don't count.
2. RLS stays on for every table, and every new table gets policies plus a database test of employer isolation and anonymous access.
3. Applicant files are served only through short-lived signed URLs after a role check, and every view is written to `audit_log`.
4. Status changes, publishing and "To confirm" rules are enforced in the database as well as in the app.
5. No applicant personal data in logs, error reports or test snapshots.

## 7. Tests and checks

1. Write or update tests for every changed behavior: unit tests for `lib/domain`, database tests for schema and RLS, and Playwright tests for user flows (plan.md §9).
2. Run type check, lint, unit tests, database tests and the build before saying a task is done. Run the E2E tests a change affects.
3. A failing test is reported as failing, with its output. Never skip, weaken or delete a test to get green.
4. Keep UI changes within design.md §3 tokens and §9 accessibility rules, and run axe on screens you touch.
5. **Feature loops before every pull request.** `docs/feature-loops.md` lists every loop a person can go through (L1–L14). Before opening or updating a pull request, run `npm run test:loops` and get every loop passing. Have a separate agent, not the one that wrote the change, read the loop list and the changed screens, update `tests/loops/loops.mjs` to match, run it and report; fix what it finds and have it run again. A new feature gets a new loop in the list and in the tests first. The pull request says how many loops passed and anything that couldn't be tested here.

## 8. Report at the end of every task

Use this layout in the pull request and in your final message:

- **What changed:** files and behavior, in plain words.
- **What was tested:** each command run and its result.
- **What remains unverified:** anything not run, mocked or assumed, including external services.
- **Open questions:** any TBD you hit.

## 9. Never without Loay's approval

1. Deploy to staging or production, or trigger a deploy workflow.
2. Change or delete data in any shared database (staging or production), run a migration there, or change Supabase, Cloudflare, DNS, GitHub or VPS settings.
3. Send real email or SMS, call a paid API outside mock mode, or create accounts with outside services.
4. Touch the marketing site (Replit), HubSpot or caretalentai.com DNS records for the website and email.
