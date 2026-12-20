# CareTalent AI: discovery decision log (100 questions)

Version 2, Dec 20, 2026. Prepared by Loay Mahmoud with Claude.

This log follows the first 50-question interview (Dec 8–10) and the Dec 11 call with Sasanka, which reset the plan to "validate first."

**Labels**
- **CONFIRMED:** Loay chose it (Dec 20) or said it earlier in his own words (date given).
- **ACCEPTED REC:** Claude's recommendation. On Dec 20 Loay said to go ahead with every suggested answer, so these stand until he changes one.
- **OPEN:** nobody on the team has answered it yet, and a guess would be invented. A recommended default is given, and the code marks it TBD.
- **OUT OF SCOPE:** not in the design-partner MVP.

---

## 1. Vision, problem, promise and success (Q1–10)

| # | Question | Answer | Label |
|---|---|---|---|
| 1 | What is the one bet behind the Jan 12 decision? | **Both sides at once:** hospital role pages that show the real job, and a nurse side that gets the truth about the job plus prep. | CONFIRMED (Dec 20) |
| 2 | Who pays first? | Hospitals with hard-to-fill RN roles pay, then CRNA buyers. Nurses use it free. Staffing firms come later. | CONFIRMED (Dec 20) |
| 3 | Which pain do the 4 calls test first? | Hidden or unclear job pages: good RNs never find the job, or can't tell what it's really like. | CONFIRMED (Dec 20) |
| 4 | What result means "build"? | 3 of 4 hospitals describe that pain without prompting, **and** 2 agree to be free design partners on a real RN role. | CONFIRMED (Dec 20) |
| 5 | North-star metric for design partners? | Qualified applicants per role per month. Cost per qualified applicant is added once a partner shares spend. | CONFIRMED (Dec 20) |
| 6 | Pilot targets? | 2× qualified applicants against each partner's baseline. The cost (−20%) and time-to-hire (−30%) targets are added only where the partner shares spend and ATS dates. | ACCEPTED REC |
| 7 | Candidate promise? | "Know what the job really is before you apply, and never fall into the black hole." | CONFIRMED (Dec 8) |
| 8 | What must the mockup test prove? | Which of the three screens (recruiter page review, applicant phone page, dashboard) the hospital wants first. Ask them to rank. | ACCEPTED REC |
| 9 | Success by May 2027? | 1–2 free design partners live on real roles. A first paid pilot is the stretch goal. | ACCEPTED REC |
| 10 | Who decides build, revise or pause? | The 4 partners together, with Sasanka deciding if they disagree. Product scope also needs Loay's OK as Product Co-Founder. | ACCEPTED REC |

## 2. Audience, personas and use cases (Q11–20)

| # | Question | Answer | Label |
|---|---|---|---|
| 11 | Main buyer persona? | Whoever owns RN hiring: a nurse recruiter or talent acquisition leader at a hospital with hard-to-fill RN roles. | CONFIRMED (Dec 12 Slack) |
| 12 | Which hospitals first? | Community or regional hospitals rather than large academic systems. Rec: they decide faster and have less IT in the way. | ACCEPTED REC |
| 13 | Which roles first? | 1–3 hard-to-fill RN roles per partner, such as ICU, ED or night med-surg. | ACCEPTED REC |
| 14 | Main nurse persona? | An experienced RN (2+ years) weighing a move, reading on a phone after a shift. | ACCEPTED REC |
| 15 | New-grad RNs? | Later (v1.1). Their questions (residency, preceptors) need their own page sections. | ACCEPTED REC |
| 16 | CRNA? | After the RN partners. One hand-written CRNA page only if a partner asks. | CONFIRMED (Dec 8) |
| 17 | The nurse manager's role? | Checks the unit facts in the intake (ratios, team, a typical night) by email or on the intake call. No login. | ACCEPTED REC |
| 18 | Finance? | No login. Gets a one-page monthly summary by email (v1.1 for design partners). | CONFIRMED (Dec 8), timing ACCEPTED REC |
| 19 | Staffing firms? | Later, after hospital partners. | CONFIRMED (Dec 20, Q2) |
| 20 | Who gives nurse-side feedback? | The nurse advisory board (Carly Wellington and others) reviews the applicant page before a partner goes live. | ACCEPTED REC |

## 3. Features, MVP scope, exclusions and edge cases (Q21–30)

| # | Question | Answer | Label |
|---|---|---|---|
| 21 | Employer features in the MVP? | Intake → AI-drafted role page → recruiter edits and approves → CareTalent final OK → published. Also one tracked link per job board, an applicant list with statuses, and a dashboard of qualified applicants per role by source. | ACCEPTED REC |
| 22 | Nurse features in the MVP (Q1 "both sides")? | A mobile role page with the real job ("a night on this unit," ratios, team, pay, shift), 2–3 fit questions, a 3-minute apply, instant confirmation, a private status link and a per-role interview prep guide. The career toolkit stays on the marketing site. | ACCEPTED REC |
| 23 | Spend tracking? | Optional manual entry per board per month. CSV import stays in the code but is hidden. | ACCEPTED REC |
| 24 | Programmatic ads? | The XML feed and pixel slot already in the code stay switched off. Turn them on only if a partner uses Joveo or Appcast. Sasanka said hospitals rarely use Joveo. | ACCEPTED REC |
| 25 | Video or voice intro? | Out of the MVP and moved to v1.1, against the Dec 8 plan. It adds bias and legal risk and doesn't test the Q3 pain. | ACCEPTED REC |
| 26 | A/B tests of page versions? | v1.1. Design partners won't bring enough traffic. | CONFIRMED (Dec 8) |
| 27 | How the MVP tackles "hidden" job pages | Role pages can be indexed: JobPosting structured data (Google for Jobs), a sitemap, fast mobile pages and a shareable link per board. | ACCEPTED REC |
| 28 | Closed job or duplicate application? | A closed job shows "position filled" and links to other open roles. The same email applying to the same job merges into one application. | CONFIRMED (Dec 8) |
| 29 | Failed fit question? | No license blocks the application, with a clear message. Other answers only flag it for the recruiter. | CONFIRMED (Dec 8) |
| 30 | Out of scope? | Marketplace, resume search, AI matching or scoring, full ATS integration, self-serve sign-up, automated bidding, buying media, AI video analysis, hospital SSO, license checks, SMS, in-app billing, nurse accounts and the career-toolkit app. | CONFIRMED (Dec 8), plus ACCEPTED REC |

## 4. User journeys, onboarding, roles and permissions (Q31–40)

| # | Question | Answer | Label |
|---|---|---|---|
| 31 | Employer onboarding? | Done for them. CareTalent creates the employer and invites the recruiter by email. No self sign-up. | CONFIRMED (Dec 8) |
| 32 | Who fills the intake? | For design partners, CareTalent fills it on a 20-minute call with the recruiter. | ACCEPTED REC |
| 33 | Roles? | CareTalent admin, employer admin and recruiter. Finance has no login. | CONFIRMED (Dec 8) |
| 34 | Who gives the CareTalent final OK on pages? | Sasanka and/or Levon. | CONFIRMED (Dec 8) |
| 35 | Applicant journey? | Board ad → role page → fit questions → apply → confirmation with prep guide and status link → status emails. | CONFIRMED (Dec 8) |
| 36 | Where does the application go? | It stays in CareTalent and is emailed to the recruiter with the resume, plus a CSV export. Whether a partner's ATS needs a second apply is unknown until the calls. | OPEN (which ATS) |
| 37 | Response promise? | Instant confirmation, an email on every status change, and a "still reviewing" note after 5 days without one. | ACCEPTED REC |
| 38 | Recruiter time budget? | Approving a page takes under 15 minutes. | ACCEPTED REC |
| 39 | Who owns page facts? | The recruiter owns pay and ratio accuracy. AI can't publish. | CONFIRMED (Dec 8) |
| 40 | Leaving? | An employer can export applicants and unpublish pages at any time. | ACCEPTED REC |

## 5. UI/UX, design, accessibility and responsiveness (Q41–50)

| # | Question | Answer | Label |
|---|---|---|---|
| 41 | Visual identity? | The CareTalent AI brand guidelines: Geist, royal blue #364AE2 as primary, teal accents, the brand gradient used sparingly, 12 px corners and a 4 px spacing base. | CONFIRMED (brand guide Loay shared Dec 20) |
| 42 | Hospital branding on role pages? | CareTalent layout with the hospital's logo and name, and a small "Powered by CareTalent AI" footer. No hospital color themes in the MVP. | ACCEPTED REC |
| 43 | Devices? | Applicant pages mobile-first. Recruiter app desktop-first and usable on a tablet. | CONFIRMED (Dec 8) |
| 44 | Accessibility? | WCAG 2.1 AA on applicant pages. | CONFIRMED (Dec 8) |
| 45 | Languages? | English only; Spanish later. | CONFIRMED (Dec 8) |
| 46 | Mockup styling? | Restyle the RN mockup to the brand guide (it uses Inter and #0B5E5E today) before Sasanka's calls, if it can be done in under an hour. | ACCEPTED REC |
| 47 | Imagery? | Flat brand illustrations, not photos. | CONFIRMED (brand guide) |
| 48 | Tone? | Plain and honest on the nurse side. The employer side may say "recruiting," because buyers search for it. | ACCEPTED REC (Dec 11 note) |
| 49 | Honest states? | "To confirm" markers on drafts and an "Unknown source" row on the dashboard, never a guess. | CONFIRMED (Dec 8) |
| 50 | Dashboard? | One screen: for each role, visits → applicants → qualified, by source. | ACCEPTED REC |

## 6. Data model, Supabase, privacy and authentication (Q51–60)

| # | Question | Answer | Label |
|---|---|---|---|
| 51 | Stack? | Next.js and Supabase, reusing the Milestone 1 code. | CONFIRMED (Dec 8) |
| 52 | Code ownership? | A CareTalent GitHub organization. Requested from Sasanka Dec 12; not confirmed as created. | OPEN (org created?) |
| 53 | Tables? | The M1 model (orgs, memberships, jobs, role_pages, fit_questions, channels, tracked_links, visits, applicants, applications, tokens, status_events, prep_guides, outbox, audit_log), plus optional spend_entries. | CONFIRMED (Dec 8) |
| 54 | Separating employers? | Row-level security on every table. | CONFIRMED (Dec 8) |
| 55 | Recruiter sign-in? | Magic link, Google or Microsoft. CareTalent admins also need two-factor sign-in. | CONFIRMED (Dec 8) |
| 56 | Applicant sign-in? | None. A private link per application that lasts 90 days. | CONFIRMED (Dec 8) |
| 57 | Retention? | Candidate data is deleted 12 months after the application, or sooner on request. | CONFIRMED (Dec 8) |
| 58 | Patient data? | None, so HIPAA doesn't apply. Candidate data is still treated as sensitive. | CONFIRMED (deck v4) |
| 59 | Files? | Resumes as PDF or DOCX up to 5 MB, in private storage, opened through links that expire after 10 minutes. | CONFIRMED (Dec 8) |
| 60 | Tracking on applicant pages? | Only our own events table. No HubSpot or ad pixels by default. A partner's own pixel only on request, behind a consent notice. | ACCEPTED REC |

## 7. APIs, integrations, AI and automations (Q61–70)

| # | Question | Answer | Label |
|---|---|---|---|
| 61 | AI jobs? | Role-page drafts and prep guides, on CareTalent's own Anthropic account and never Loay's. | CONFIRMED (Dec 9) |
| 62 | AI limits? | AI never scores, ranks or rejects candidates, and no candidate data is sent to it. | CONFIRMED (Dec 8) |
| 63 | Invented facts? | Missing facts become "To confirm" markers, which block approval. | CONFIRMED (Dec 8) |
| 64 | Email? | Resend from a CareTalent domain, sent as "[Hospital] Careers via CareTalent." | CONFIRMED (Dec 8) |
| 65 | HubSpot? | Marketing site and employer contact form only. No app integration in the MVP. | ACCEPTED REC |
| 66 | Search visibility? | JobPosting structured data and a sitemap are on. The Indeed-style XML feed is off by default. | ACCEPTED REC |
| 67 | ATS integration? | None in the MVP. | CONFIRMED (Dec 8) |
| 68 | Ad platforms? | Tracked links only. Pixels and spend APIs come later. | CONFIRMED (Dec 8) |
| 69 | Automations? | Instant confirmation, status-change emails, the 5-day nudge and a weekly recruiter digest. | CONFIRMED (Dec 8) |
| 70 | Model? | Claude Sonnet 5.5 (`claude-sonnet-5-5`), with mock mode in development. | ACCEPTED REC |

## 8. Revenue, payments, operations and support (Q71–80)

| # | Question | Answer | Label |
|---|---|---|---|
| 71 | Design partners pay? | No, they're free. | CONFIRMED (Dec 11 call) |
| 72 | Prices after partners? | Tiers by number of active roles. Kimberly owns the numbers. Deck v4 aims at $6K+ a year per hospital. | OPEN (prices) |
| 73 | First pilots after partners: free or small paid? | Rec: a small paid pilot credited toward the contract. Sasanka and Kimberly decide. | OPEN |
| 74 | Billing in the app? | None. Invoices are done by hand. | CONFIRMED (Dec 8) |
| 75 | Who runs partner operations? | Sasanka and Levon (intake calls, page review, check-ins). Loay writes a one-page runbook. | ACCEPTED REC |
| 76 | Support? | A free support@ alias, with a reply by the next business day. | ACCEPTED REC |
| 77 | Tool budget now? | About $108 a month, cancellable, and nothing more until the build decision. The Claude plan (Team $150 or Max $100) still waits on Sasanka's answer. | OPEN (Claude plan) |
| 78 | Legal before the first live partner? | A privacy policy, candidate terms and a short data agreement. Attorney or Termly isn't decided. | OPEN |
| 79 | Company and IP? | The MOU assigns code to the company before code moves into the CareTalent org. Sasanka is drafting it; the company isn't incorporated yet. | OPEN |
| 80 | Loay's time? | 5 hours a week, async. Only "site down" is urgent. | CONFIRMED (Dec 10) |

## 9. Testing, security, reliability and failure scenarios (Q81–90)

| # | Question | Answer | Label |
|---|---|---|---|
| 81 | What gets tested? | Attribution, employer separation, fit rules and emails. | CONFIRMED (Dec 8) |
| 82 | End-to-end tests? | Playwright, mobile apply flow first. | CONFIRMED (Dec 8) |
| 83 | Bots and abuse? | Cloudflare Turnstile and rate limits on apply. | CONFIRMED (Dec 8) |
| 84 | Audit? | Every applicant view and status change is logged. | CONFIRMED (built in M1) |
| 85 | Failures? | Emails queue and retry. If AI is down, pages are edited by hand. If the database is down, pages are served from cache and the apply form says "try again." | CONFIRMED (Dec 8) |
| 86 | Attribution honesty? | An "Unknown source" row, never a guess. | CONFIRMED (Dec 8) |
| 87 | Backups? | Supabase Pro from the first live partner, plus one test restore. | CONFIRMED (Dec 8) |
| 88 | Secrets? | Server-only. No service-role key in the browser or GitHub. | CONFIRMED (Dec 8) |
| 89 | Hospital security questionnaires? | A one-page security overview, ready before the first partner. | ACCEPTED REC |
| 90 | Sharing logins (Stephanie asked for website login, Dec 20)? | No passwords over Slack or email. Use invites: Replit collaborator, GoDaddy delegate access, HubSpot user seats. | ACCEPTED REC |

## 10. Deployment, monitoring, roadmap and launch readiness (Q91–100)

| # | Question | Answer | Label |
|---|---|---|---|
| 91 | Environments? | Local now. Staging and production only after a "build" decision. | CONFIRMED (Dec 11 call) |
| 92 | Hosting? | A Hostinger VPS with Cloudflare DNS and TLS, plus Supabase Cloud. | CONFIRMED (Dec 11 plan) |
| 93 | App domain? | `jobs.caretalentai.com` for the MVP; the hospital's own subdomain later. Sasanka hasn't agreed to the sub-address yet. | OPEN (Sasanka's OK) |
| 94 | DNS access? | Delegate access to add one sub-address, after a build decision, leaving website and email records untouched. | CONFIRMED (Dec 12 Slack) |
| 95 | Monitoring? | Sentry free tier, an uptime monitor and an in-app funnel, added when the first partner goes live. | CONFIRMED (Dec 11 call) |
| 96 | Milestones? | Calls and mockup by Jan 9 → decision Jan 12 → design-partner slice by Feb 14 → 1–2 partners live Feb–Mar (lighter weeks in Ramadan, about Feb 8–Mar 9) → pilot employers lined up by Mar 1 → paid pilots by Apr 30. | ACCEPTED REC |
| 97 | Who writes code after Jan 12? | Loay with Claude agents at 5 hours a week. Help may come from Sasanka's US engineer friend or Loay's students. Nothing is agreed. | OPEN |
| 98 | Launch checklist? | Legal pages, data agreement, one approved real page, tracked links tested per board, SPF/DKIM/DMARC, baseline recorded, support alias, runbook, security overview. | CONFIRMED (Dec 8) + Q89 |
| 99 | When to revise or pause? | Revise if fewer than 3 of 4 hospitals share the pain. Pause if no design partner signs by Feb 28. | ACCEPTED REC |
| 100 | The nurse career toolkit on caretalentai.com? | Stays on the Replit marketing site and isn't built in the app. Revisit after 2 live partners. The site's employer section should mention role pages. | ACCEPTED REC (site copy is Stephanie's and Sasanka's call) |
