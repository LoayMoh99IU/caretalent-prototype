# CareTalent AI: build plan

v2, Dec 20, 2026. Follows `product-brief.md` (v2), `discovery-log.md` (Q1–100) and `design.md` (v2). It replaces the Dec 11 plan, which assumed a Jan 9 working MVP and a second engineer.

Anything marked **TBD** is undecided. Agents must not fill it in; they ask.

---

## 0. What changed from the Dec 11 plan

| # | Change | Why |
|---|---|---|
| C1 | No building until the **Jan 12 build/revise/pause decision** | Dec 11 call; Q4 |
| C2 | Scope cut to the **design-partner slice** (brief §5). Feed, pixel and CSV import switched off; video intro, A/B tests and finance report moved to v1.1 | Q23–Q25 |
| C3 | North star is **qualified applicants per role per month**; cost per qualified applicant only where spend is shared | Q5, Q6 |
| C4 | New: role pages are **findable** (JobPosting structured data, sitemap) | Q3, Q27 |
| C5 | No second engineer. Loay builds with Claude agents at 5 hours a week | Dec 11 call; Q97 open |
| C6 | Staging, production, Sentry and Supabase Pro only after a build decision and a first partner | Dec 11 call; Q91, Q95 |
| C7 | Brand tokens come from the CareTalent AI brand guidelines | Q41 |

**Dec 30, 2026, Loay's request:** the clickable prototype gets eight nurse features ahead of the Jan 12 decision: roles from your skills with a career toolkit, voice or video resume, interview prep, a commitment form, a day-in-the-life video, assigned prep guides, and talking instead of typing. They're for showing on nurse calls and live in the prototype only. The product scope in §2 hasn't changed, and §2.3 still holds: nothing here uses AI, scores a nurse or stores media. After the first nurse call the same day, three small additions followed on the same terms: a typical day in the hospital's other jobs, what a role asks of your time, and who you'd report to. See `nurse-features.md`.

## 1. Goals and metrics

**Goal:** 1–2 free design-partner hospitals use CareTalent role pages on real hard-to-fill RN roles by March 2027, and we can show whether the pages bring more qualified RNs (Q9).

**Metric definitions** (in `lib/domain/metrics.ts`, unit-tested):
- **Qualified applicant:** an application whose status has ever been `qualified`, `interview` or `hired`.
- **North star:** qualified applicants per role per calendar month, by source (`last_link_id`), with "Unknown source" where it's null.
- **Baseline:** the qualified applicants per month for that role before the pilot, entered by CareTalent from the partner's own numbers (`jobs.baseline_qualified_per_month`, nullable).
- **Cost per qualified applicant:** shown only when that board and month have a spend entry.
- **Secondary:** visit-to-apply rate, fit pass rate, share of applicants updated within 24 hours.

## 2. Scope

### 2.1 In the design-partner slice (brief §5)

| Area | Feature | Status in M1 code |
|---|---|---|
| Role pages | Intake → AI draft with "To confirm" → recruiter approve → admin publish | Built; restyle to tokens |
| Findability | JobPosting JSON-LD, `sitemap.xml`, `robots.txt`, canonical URLs | **New** |
| Apply | Fit questions, resume upload, duplicate merge, Turnstile, rate limit | Built |
| Nurse follow-up | Confirmation email, status link, status emails, 5-day nudge | Built except the nudge |
| Prep guide | AI-drafted per role, reviewed by a person, shown on done and status pages | **New** (was S2) |
| Tracked links | One per job and board, source capture | Built |
| Dashboard | Visits → applicants → qualified per role by source, plus baseline | Rework (was cost-first) |
| Spend | Manual monthly entry, optional | Built |
| Admin | Employers, invites, review queue, publish, health | Built |

### 2.2 Feature flags (env `FEATURES`, comma-separated; all off by default)

`feed_xml`, `conversion_pixel`, `spend_csv`, `intro_media`, `ab_tests`, `finance_report`. A flagged-off feature returns 404 from its routes, and its UI is hidden. Turning one on needs Loay's approval.

### 2.3 Exclusions

Marketplace, resume search, AI matching, ranking or scoring, AI analysis of media, ATS integration, self-serve sign-up, automated bidding, buying media, hospital SSO, license verification, SMS, billing, nurse accounts, the career-toolkit app, patient data of any kind, and HubSpot or ad trackers on applicant pages (Q30, Q60).

### 2.4 Phases and gates

| Phase | When | Work | Exit gate (all true) |
|---|---|---|---|
| **P0 Validate** | Now – Jan 9 | No product code. Mockup restyled to brand (Q46). Sasanka's 4 calls; Loay reviews recordings | Recordings and notes shared; 1-page pain summary written |
| **Gate** | ~Jan 12 | 4 partners decide | **Build** only if 3 of 4 share the pain **and** 2 hospitals commit a real role (Q4). Otherwise revise the mockup or pause (Q99) |
| **P1 Foundations** | Week after a build decision | Repo moved into the CareTalent GitHub org (Q52); MOU with IP assignment signed (Q79); staging on VPS; DNS sub-address (Q94); Claude plan for CareTalent (Q77) | Staging serves `/api/health`; CI green on `main`; the org owns every account |
| **P2 Design-partner slice** | By Feb 14 (TBD after gate) | §2.1 changes on top of M1 | E1–E8 pass; security checklist §10 passes; one real role page published on staging |
| **P3 First partner live** | Feb–Mar | Production, Supabase Pro, Sentry, uptime monitor, legal pages | Launch checklist §13 done |

Ramadan (about Feb 8 – Mar 9) means lighter weeks for Loay: plan P2 to finish before Feb 8 where possible.

## 3. Architecture

```
Browser ──HTTPS──▶ Cloudflare (DNS, proxy, TLS, basic WAF, Turnstile)
                       │ Full (strict) TLS, Cloudflare Origin Certificate
                       ▼
           Hostinger VPS (Ubuntu LTS; plan TBD)
           ├─ nginx (443, only Cloudflare IP ranges)
           ├─ web    : Next.js (App Router, standalone) in Docker
           └─ worker : Node process in Docker (outbox, schedules, retention)
                       │
                       ▼
           Supabase Cloud: Postgres + Auth + Storage (private buckets)
                       │
External: Anthropic API (CareTalent's own account) · Resend · Sentry (P3)
```

- One repo, one Next.js app with three route areas (public, `/app`, `/admin`) and one worker built from the same code.
- Emails go through an `outbox` table written in the same transaction as the event; the worker sends and retries.
- Public role pages are server-rendered and cached, and refreshed on publish.
- The **marketing site** (caretalentai.com on Replit, HubSpot tracking, Beehiiv/HubSpot newsletter, nurse career toolkit) is **separate** and out of this repo. The app links to it, and it links to the app.

### 3.1 Project structure

```
/
├─ AGENTS.md  design.md  plan.md  product-brief.md  discovery-log.md  README.md
├─ app/
│  ├─ (public)/[org]/page.tsx            hospital's open roles
│  ├─ (public)/[org]/[job]/...           role page, apply, done
│  ├─ (public)/a/[token]/...             status + prep guide
│  ├─ t/[code]/route.ts                  tracked-link redirect
│  ├─ sitemap.ts  robots.ts              findability (new)
│  ├─ feeds/[org]/route.ts               flag: feed_xml
│  ├─ app/...                            recruiter app
│  ├─ admin/...                          CareTalent admin (2FA)
│  └─ api/...                            route handlers (§6)
├─ components/                           shadcn/ui restyled + domain components
├─ lib/
│  ├─ server/                            server-only: supabase admin, auth guards, ai, email, storage, flags
│  ├─ domain/                            pure logic: fit rules, attribution, metrics, status machine, jobposting
│  ├─ validation/                        zod schemas
│  └─ tokens.css                         design.md §3
├─ worker/
├─ supabase/{migrations,seed.sql,tests}
├─ tests/{unit,e2e}
├─ deploy/{docker-compose.yml,nginx,scripts}
└─ .github/workflows/{ci.yml,deploy.yml}
```

### 3.2 Stack

No package outside this table without Loay's approval.

| Area | Choice |
|---|---|
| Language | TypeScript (strict), Node 22 LTS |
| Framework | Next.js App Router |
| UI | Tailwind CSS + shadcn/ui, Geist via `next/font` |
| Data, auth, files | Supabase (`@supabase/supabase-js`, `@supabase/ssr`) |
| Validation | zod |
| AI | Anthropic SDK; `ANTHROPIC_MODEL=claude-sonnet-5-5`; `AI_MODE=mock` locally (Q70) |
| Email | Resend |
| Bot protection | Cloudflare Turnstile |
| Errors (P3) | Sentry |
| Tests | Vitest; Playwright + `@axe-core/playwright` |
| Server-only guard | `server-only` (approved in M1 review: **TBD**, Loay to confirm) |
| Containers | Docker + Docker Compose |

## 4. Data model

The M1 schema stays. Every employer table has `org_id`; ids are `uuid`; money is in integer cents; every table has `created_at` and `updated_at`.

| Table | Key columns | Change in v2 |
|---|---|---|
| `orgs` | `id, slug, name, logo_path, status, features text[]` | add `features` (per-employer flags) |
| `profiles` | `user_id, full_name, is_ct_admin` | — |
| `memberships` | `org_id, user_id, role ('org_admin'\|'recruiter')` | — |
| `jobs` | `org_id, title, role_type, unit, city, state, shift, employment_type, pay_min_cents, pay_max_cents, status, opened_at, closed_at, baseline_qualified_per_month int null` | add `baseline_qualified_per_month`, split `location` → `city`, `state` (JobPosting) |
| `job_intake` | `job_id, answers jsonb, source_jd text, filled_by` | add `filled_by` (Q32) |
| `role_pages` | `job_id, version, state, content jsonb, to_confirm_count, approved_by/at, published_by/at` | — |
| `ai_generations` | `org_id, kind ('page'\|'prep'), prompt, output, model, created_by` | — |
| `fit_questions` | `job_id, position, text, kind ('license'\|'soft'), pass_answer` | — |
| `channels` | `org_id, name` | — |
| `tracked_links` | `org_id, job_id, channel_id, code` | — |
| `visits` | `org_id, job_id, link_id, utm, referrer, ua_hash, is_bot, created_at` | no raw IP |
| `applicants` | `org_id, email_norm, full_name, phone, license_state, license_number` | — |
| `applications` | `org_id, job_id, applicant_id, first_link_id, last_link_id, fit_result, answers, status, status_changed_at, resume_path, consent_terms_at` | — |
| `application_tokens` | `application_id, token_hash, expires_at` | — |
| `status_events` | `application_id, from_status, to_status, actor_user_id` | — |
| `prep_guides` | `job_id, content jsonb, state, approved_by` | now in the slice |
| `spend_entries` | `org_id, channel_id, job_id null, month, amount_cents, source` | optional |
| `outbox` | `kind, to_email, payload, status, attempts, next_attempt_at, last_error` | — |
| `audit_log` | `org_id, actor_user_id, action, target_table, target_id, meta` | — |

**Retention (Q57):** a worker job deletes applicants, applications, files and tokens 12 months after the application, or on request. Aggregate counts are kept.

## 5. Authentication, authorization, RLS

- **Recruiters and org admins:** Supabase Auth with magic link, Google and Microsoft. Public sign-up is off, so accounts exist by invite only.
- **CareTalent admins:** the same, plus required TOTP. `/admin` checks the session's assurance level.
- **Applicants:** no account. A 32-byte random token per application is emailed; only its hash is stored, and it expires after 90 days.
- **Authorization:** every server action and route handler runs `requireUser()` → `requireOrgRole(orgId, roles)` → zod parse, before any read or write.
- **RLS:** on for every table (a migration test fails otherwise). Helpers are `is_ct_admin()` and `has_org_role(org, roles)` (security definer, pinned `search_path`). Anonymous users have no direct table access; public reads and writes go through server code using the service-role client in `lib/server/supabase-admin.ts` only.
- **Database-enforced rules (from M1):** status transitions, the audit trigger, no publish while `to_confirm_count > 0`, one published version per job.
- **Storage:** `resumes` is private (10-minute signed URLs after a role check, each view logged). `logos` is public.

## 6. API contracts

JSON responses are `{ ok: true, data } | { ok: false, error: { code, message, fields? } }`, with codes `validation`, `unauthorized`, `forbidden`, `not_found`, `conflict`, `rate_limited` and `server`.

| Method and path | Who | Effect |
|---|---|---|
| `GET /t/{code}` | public | Record visit (bot filter), set `ct_src` cookie (30 days), 302 to role page keeping UTM tags |
| `GET /{org}/{job}` | public | Published role page with JobPosting JSON-LD; records a visit when no tracked link was used |
| `GET /{org}` | public | Open roles at that hospital |
| `GET /sitemap.xml`, `/robots.txt` | public | Published, open role pages only |
| `POST /api/apply` | public | multipart: job, name, email, phone, license state and number, answers, resume (PDF/DOCX ≤5 MB), terms, Turnstile token. Server re-checks fit, `422 fit_blocked` on a failed license answer, merges duplicates, stores the resume, creates the application and token, queues the confirmation |
| `GET /a/{token}` | token | Status timeline and prep guide, or redirect to `/a/expired` |
| `POST /api/a/resend` | public | Always `ok`; emails a new link if one matches |
| `GET /api/health` | public | `{ ok, version, db }` |
| `createJob`, `saveIntake` | recruiter+, ct_admin | Create the job and intake |
| `draftPage`, `draftPrepGuide` | recruiter+, ct_admin | Call Claude with intake facts only; save the generation; count markers |
| `approvePage` | recruiter+ | Refuse while markers remain (`conflict`) |
| `publishPage`, `sendBackPage` | ct_admin | Publish (supersede the old version, refresh the cache) or return with a note |
| `approvePrepGuide` | ct_admin | Required before the guide shows to applicants |
| `setStatus` | recruiter+ | Check the transition; write event, outbox email and audit log; 10-second undo for `rejected` |
| `upsertSpend` | recruiter+ | Optional monthly spend |
| `setBaseline` | ct_admin | Set `baseline_qualified_per_month` |
| `GET /api/export/applications.csv` | org_admin | Logged in `audit_log` |

## 7. Integrations and workflows

- **Anthropic (Q61–63, Q70):** CareTalent's own key and a monthly spend cap in the console. Input is intake and job description only, never candidate data. The model writes `{{TO_CONFIRM: field}}` for missing facts; output is validated with zod and retried once.
- **Resend (Q64):** sending domain **TBD** (for example `mail.caretalentai.com`), with SPF, DKIM and DMARC in DNS. Sender "[Hospital] Careers via CareTalent"; reply-to is the recruiter.
- **Turnstile:** on apply and resend-link.
- **Findability (Q27, Q66):** JobPosting fields `title`, `description`, `datePosted`, `validThrough`, `employmentType`, `hiringOrganization`, `jobLocation`, `baseSalary`, `directApply: true`. Closed jobs return 410 and leave the sitemap.
- **HubSpot (Q65):** none in the app. The marketing site's tracking code is Stephanie's setup on Replit and doesn't go on app pages (Q60).
- **Worker schedules:** outbox every minute; 5-day nudge daily at 14:00 UTC; weekly recruiter digest on Mondays at 13:00 UTC; retention purge daily.

## 8. Environment variables

`.env.example` holds names only. Real values live on the VPS (`/opt/caretalent/.env`, mode 600) and in GitHub Environments, never committed.

| Variable | Used by | Browser? |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | web | yes |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | web | yes (RLS protects data) |
| `SUPABASE_SERVICE_ROLE_KEY` | web server, worker | **never** |
| `SUPABASE_DB_URL` | CI migrations | **never** |
| `ANTHROPIC_API_KEY` | web server, worker | **never** |
| `ANTHROPIC_MODEL` | web, worker | no |
| `AI_MODE` (`live`\|`mock`) | web, worker | no |
| `RESEND_API_KEY`, `EMAIL_FROM_DOMAIN`, `EMAIL_MODE` (`send`\|`log`) | worker | **never** / no |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`, `TURNSTILE_MODE` | web | site key only |
| `TOKEN_PEPPER` | web server | **never** |
| `FEATURES` | web, worker | no |
| `CLICK_ID_PARAMS` | web | no |
| `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` (P3) | web, worker | public DSN only |
| `APP_ENV` (`local`\|`staging`\|`production`) | all | no |

## 9. Testing

- **Unit (Vitest, `lib/domain`):** fit rules, attribution (first and last touch, unknown), metrics (qualified per role per month, baseline comparison, cost only with spend), status machine, To-confirm detection, JobPosting builder.
- **Database tests (local Supabase):** employer isolation, no anonymous access, RLS on every table, the status and publish rules.
- **E2E (Playwright, Pixel-class phone + 1280 px desktop; each test seeds its own data; AI, email and Turnstile mocked):**

| # | Test |
|---|---|
| E1 | Tracked link → role page → fit passed → apply with resume → done page → outbox email; dashboard credits the right board and counts the applicant |
| E2 | License "No" blocks; soft "No" flags |
| E3 | Same email and job twice merges into one application |
| E4 | Draft (mock AI) can't be approved with a marker; fixed, approved, published by admin; public page has valid JobPosting data and appears in the sitemap |
| E5 | Recruiter of hospital A can't open hospital B's job or applicant by URL |
| E6 | Status change → event, outbox email, status page updated, audit row |
| E7 | Expired status link → `/a/expired`; resend always shows the same message |
| E8 | axe: no serious violations on role page, apply, done, dashboard, page review |

CI runs the whole suite. A person smoke-tests staging against real services before each production release.

## 10. Security checklist (gate for every release)

1. No service-role, AI or email key in client bundles; CI greps `.next/static` and fails on a match.
2. Every mutating action checks user, role and zod schema on the server.
3. RLS on for every table; database tests pass.
4. Uploads checked by size, MIME type and file signature; stored under random names; signed URLs only.
5. Tokens hashed, 90-day expiry, rate-limited.
6. No applicant names, emails, phones or resumes in logs or Sentry (scrubbing on).
7. Headers: CSP (self, Turnstile, Sentry only; no marketing scripts), HSTS, `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'none'`.
8. `npm audit --omit=dev` shows no high or critical issues; Dependabot on.
9. VPS: SSH keys only, root login off, firewall allows 443 from Cloudflare and 22 from admin IPs (TBD), unattended security updates.
10. Shared accounts by invite only, never by sending a password (Q90).

## 11. Monitoring (P3, Q95)

Sentry for web and worker with releases tagged by git SHA; an uptime monitor on `/api/health` (provider TBD) alerting Loay and Sasanka; a worker heartbeat and outbox lag on `/admin/health` (alert if more than 15 minutes behind or any email `failed`); the funnel from our own tables. No other analytics tool.

## 12. GitHub workflow, deployment, backup, rollback

### 12.1 Workflow
- The repo lives in the **CareTalent GitHub organization** (Q52). `main` is protected.
- Short branches `feat/…`, `fix/…`, `chore/…`, one issue each, with acceptance checks.
- Every pull request: what changed, how it was tested, what is unverified (AGENTS.md).
- **CI (`ci.yml`, target under 5 minutes):** install → type check → lint → unit → local Supabase + migrations → database tests → build → bundle secret scan → Playwright E1–E8.
- **Merging** needs CI green plus Loay's approval. An agent's review doesn't count.

### 12.2 Deployment (Hostinger VPS + Cloudflare)
- GitHub Actions builds `web` and `worker` images on merge to `main`, tagged by SHA, pushed to GitHub Container Registry.
- **Staging** deploys automatically (SSH → `deploy.sh <sha>`) after migrations run on the staging Supabase project.
- **Production** is a GitHub environment that **requires manual approval** by Loay or Sasanka. Migrations run first, then containers swap.
- **Cloudflare:** proxied records for the app (`jobs.` TBD, Q93) and `staging.`; SSL mode Full (strict) with an Origin Certificate; Always Use HTTPS; HSTS; a rate-limit rule on `/api/apply`. Only the app's own records are touched; website and email DNS records stay as they are (Q94).
- **Supabase:** two projects (staging, production). Free tier until P3, Pro from the first live partner (Q87).
- One VPS with two compose projects to start (TBD whether to split later).

### 12.3 Backup and rollback
- Supabase Pro daily backups, plus a weekly `pg_dump` to off-site storage (provider TBD).
- One restore drill into staging before the first partner, with its time recorded.
- `rollback.sh <previous-sha>` redeploys the previous image in under 5 minutes.
- Migrations are forward-only (expand → migrate → contract). Drops and renames need their own approved release.

### 12.4 Release gates
CI green; staging smoke test by a person (one apply, one status change, one dashboard check); §10 reviewed; no critical Sentry errors on staging; manual approval in GitHub.

## 13. Launch checklist (P3, Q98)

1. Privacy policy and candidate terms published (owner and author TBD, Q78).
2. Short data agreement signed with the partner hospital.
3. One real role page approved by the recruiter and given the final OK by CareTalent.
4. Tracked links tested end to end on each board the partner uses.
5. SPF, DKIM and DMARC set for the sending domain.
6. The partner's baseline recorded (`setBaseline`).
7. Support alias live, with replies by the next business day.
8. One-page ops runbook written (Q75) and one-page security overview ready (Q89).
9. Nurse advisory board reviewed the applicant page (Q20).
10. Restore drill done.

## 14. Measurable acceptance criteria

| # | Criterion | Verified by |
|---|---|---|
| A1 | A tracked click that ends in an application is credited to that board every time the cookie or query is present; otherwise "Unknown source" | E1, unit |
| A2 | Confirmation email sent within 2 minutes (outbox p95) | Staging metrics |
| A3 | No cross-employer reads through UI, API or anonymous key | E5, database tests |
| A4 | No publish while any marker remains, enforced in the database | E4, database tests |
| A5 | Role page LCP under 2.5 s on a mobile 4G profile | Lighthouse on staging |
| A6 | Dashboard "qualified per role per month" matches a hand count on seed data | Unit fixture |
| A7 | Every published open role has valid JobPosting data and is in the sitemap | E4, unit |
| A8 | Rollback under 5 minutes; restore drill done and timed | Drills |
| A9 | No secrets in repo, bundle or logs | CI scan, review |
| A10 | A design partner's recruiter approves a page in under 15 minutes | Timed in the first intake |

## 15. Open items (TBD)

1. App domain and sub-address (Q93), and DNS delegate access (Q94).
2. CareTalent GitHub org created; MOU with IP assignment (Q52, Q79).
3. Claude plan for CareTalent (Q77) and the Anthropic monthly cap.
4. Which ATS each partner uses (Q36).
5. Legal pages: attorney or Termly (Q78).
6. Who writes code after Jan 12 (Q97).
7. Hostinger plan size; off-site backup and uptime providers.
8. Approval of the `server-only` package from the M1 review.
9. Phase P2 end date, set at the gate.
