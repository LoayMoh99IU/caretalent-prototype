# CareTalent AI Prototype

A clickable prototype for the CareTalent AI customer calls (Dec 2026), built from the approved Product Brief v2 in `docs/`.

It's published as two sites from one codebase:

- **The nurse site**, at the main address: what a nurse gets. It has no recruiter pages, so typing `/recruiter` shows the not-found page.
- **The team's copy**, under `/team`: the start page, both views and the earlier prototype. Keep this address inside the team.

What's in them:

- **Nurse view** (`/nurse`): a mobile role page that shows the real job (pay, shift, ratio, team, a shift on the unit, the interview steps), fit questions where only the license blocks, a 3-minute apply with no account, and a private status page with interview prep. Since Dec 30 also: roles from your skills, a career toolkit, voice or video resume, a commitment form, a sample day-in-the-life video, guides a recruiter can send, a typical day in the hospital's other jobs, what a role asks of your time and who you'd report to (`docs/nurse-features.md`).
- **Recruiter view** (`/team/recruiter`): qualified applicants per role by job board against the hospital's usual monthly count, an AI-drafted role page that can't be approved while any "To confirm" item remains, an applicant list with status changes (emails are simulated, with a 10-second undo for rejections), and a tracked link per job board.

The hospital, roles, pay and monthly numbers are invented sample data in `lib/demo.ts`. Applications, status changes and page approvals are saved in the Supabase demo project (`supabase/migrations/0006_role_pages_prototype.sql`, called from `lib/protoDb.ts`), so you can apply as a nurse on your phone and find yourself in the recruiter's list on a laptop. The browser only remembers which application is yours and whether you approved the ICU draft.

The tables have row level security with no policies; the browser reaches them only through database functions, and none of those returns an applicant's email, phone or license number. The recruiter view has no sign-in yet: it isn't on the nurse site, but anyone who has or guesses the `/team` address can see applicant names, roles and statuses. Use test data only.

The earlier prototype (programmatic ads, A/B tests, ad-spend ROI, backed by the Supabase demo project) is still at `/team/v1`, and everything below describes it.

## Project docs

`docs/product-brief.md`, `docs/discovery-log.md`, `docs/design.md`, `docs/plan.md` and `docs/AGENTS.md` are the approved project context. This prototype is the P0 "mockup before building" step in `docs/plan.md`; the real app is built only after the Jan 12 build decision.

---

## Feature-loop tests

`docs/feature-loops.md` lists the 27 loops: what a person can go through (apply, status round trip, review and approve, tracked links, reset, roles from your skills, voice and video resumes, interview prep, errors and more), plus checks that the nurse site holds nothing of the recruiter view, that "Skip to content" works and stays hidden until it's needed, and that every screen follows the brand. `npm run test:loops` builds both sites as they're published, twice (with a stand-in database, `NEXT_PUBLIC_PROTO_DB=local`, and `offline` for the error loop), serves them and runs every loop in a headless browser. The first run on a laptop needs Playwright and its Chromium, installed outside the project's dependencies:

```
npm i --no-save playwright && npx playwright install chromium
npm run test:loops
```

The stand-in database (`lib/protoDbLocal.ts`) follows the same rules as the Supabase functions, so these tests cover the screens; the database functions themselves were checked separately against the demo project.

## The earlier prototype (`/team/v1`)

A working prototype of the first three features CareTalent AI described for healthcare employers:

1. **Smart job ads**: post one job to many boards, track which boards send qualified clinicians (not just clicks), and move budget toward them.
2. **Hiring dashboards**: spend, applicants, hires and 365-day retention, by job board, role and month, plus an A/B test of two versions of a post.
3. **Ad spend ROI**: what each job-ad dollar bought, from the first click to a hire who stayed a full year.

All data is sample data for a fictional employer, "Riverside Health System."

**Stack:** Next.js 14 (App Router, TypeScript, static export) · Supabase (Postgres, row level security, Realtime) · GitHub Pages.

## How it works

```
Browser (Next.js static site)
   │  reads tables and views          ─►  Postgres (Supabase), row level security: read-only
   │  calls post_job / advance_job /  ─►  SECURITY DEFINER functions that validate input
   │        rebalance_job (RPC)            and keep the demo bounded
   └─ subscribes to jobs + activity   ◄─  Supabase Realtime (live activity feed)
```

### Data model (`supabase/migrations`)

| Table | Holds |
|---|---|
| `employers` | hospitals, health centers, staffing firms |
| `job_boards` | Indeed, LinkedIn, Vivian Health… with cost per click and conversion rates |
| `roles` | ICU RN, ED RN, Med/Surg RN, NP, PA, CRNA |
| `jobs` | each opening: title, role, location, monthly budget, days live |
| `postings` | one job on one board, with its share of the budget |
| `posting_daily` | spend, clicks, applicants, qualified and hires per posting per day |
| `activity` | the live feed (new applicants, accepted offers, rebalances) |
| `hiring_monthly` | 18 months of history behind the dashboard and ROI views |
| `ab_tests` | two versions of a post with views, applies and qualified applicants |

`posting_totals` is a view that sums `posting_daily` per job and board.

### Security

- Every table has row level security with **read-only** policies. The browser cannot insert, update or delete rows directly.
- The only writes are three functions: `post_job`, `advance_job` and `rebalance_job`. They validate every argument and cap the demo (30 visitor-posted jobs, 14 days per call, 365 days per job, 60 feed items per job), so the public demo can't be used to fill the database.
- Supabase's advisor flags these functions as callable by anonymous users. That is intentional for a public demo; a real product would require sign-in and scope every row to the user's employer.

### Budget rebalancing

`rebalance_job` weights each board by qualified applicants per dollar raised to the power 1.5, keeps every board at a 4% floor so the system keeps learning, and normalizes the shares. The UI previews the same calculation before you apply it.

### A/B test

A two-proportion z-test on apply rate (applications ÷ views), with the sample size needed at 95% confidence and 80% power when the result isn't significant yet.

## Run it locally

```bash
npm install
npm run dev          # everything, for the team
npm run build:site   # both sites into out/, the way they're published
```

It connects to the demo Supabase project by default. To use your own, copy `.env.example` to `.env.local`, then run the SQL files in `supabase/migrations` in order (Supabase dashboard → SQL editor).

## Deploy

Pushing to `main` builds both sites (`npm run build:site`) and publishes them to GitHub Pages (`.github/workflows/deploy.yml`). In the repo's **Settings → Pages**, set **Source** to **GitHub Actions** once.

### Going live

`main` here is the staging copy. The live site, `prototype.caretalentai.com`, is served by [caretalent-mvp](https://github.com/LoayMoh99IU/caretalent-mvp):

1. A push to `main` here opens a pull request in `caretalent-mvp`, or updates the open one (`.github/workflows/release-pr.yml`, `scripts/release-pr.sh`).
2. That pull request checks that the site builds.
3. Merging it publishes the live site (`.github/mvp/deploy.yml`, copied into `caretalent-mvp`).

Change code here, never in `caretalent-mvp`: each release replaces everything in it. Both sites use the same Supabase demo project unless one is pointed elsewhere.

`public/standalone.html` is the earlier single-file version that saves to the browser instead of a database.

---

Prepared by Loay Mahmoud.
