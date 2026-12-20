# CareTalent AI: Product Brief and MVP scope (v2)

Dec 20, 2026 · Prepared by Loay Mahmoud with Claude · Status: **approved by Loay, Dec 20, 2026**

Built from the 100-question log (`discovery-log.md`), the Dec 11 call with Sasanka, weekly notes #1–3, the RN mockup and the CareTalent AI brand guidelines. v2 replaces the Dec 11 brief, which assumed a Jan 9 working MVP and a second engineer.

---

## 1. Context

- CareTalent AI is a 4-partner, part-time, self-funded startup that isn't incorporated yet. The partners are Sasanka Atapattu (founder, sales), Stephanie Kelly (marketing), Kimberly Taylor (finance) and Loay Mahmoud (Product Co-Founder, 5 hours a week). Levon helps as the product voice on customer calls.
- It grew out of NPHire: hospital customers asked for it when NPHire moved to staffing.
- Right now the work is **validation, not building.** Sasanka runs 4 recorded calls with RN hiring owners, each ending with a mockup test. The partners then decide around **Jan 12** whether to build, revise or pause. Coding is paused until then.

## 2. Problem

Hospitals spend heavily getting RN jobs in front of nurses, yet good RNs don't apply. Their jobs are hidden (two hospitals had IT blocks that kept them out of search) or unclear (a posting never shows what a shift is really like). Nurses are left guessing what they're walking into, and many go quiet.

**Hypothesis the calls test (Q3):** hidden or unclear job pages are why hard-to-fill RN roles stay open.

## 3. Promise

- **To hospitals:** keep your job boards. CareTalent makes each hard-to-fill role easy to find and honest to read, and shows how many qualified RNs each board brings.
- **To nurses (Q7):** "Know what the job really is before you apply, and never fall into the black hole."

## 4. Who it's for

| Who | Role in the MVP |
|---|---|
| Nurse recruiter / TA leader at a community or regional hospital with hard-to-fill RN roles | Buyer and main user: approves pages, works applicants, reads the dashboard |
| Experienced RN (2+ years) on a phone | Reads the role page, applies in 3 minutes, gets prep and status updates, free |
| Nurse manager | Checks the unit facts during intake, no login |
| CareTalent (Sasanka, Levon) | Runs intake and gives the final OK on every page |
| Later | CRNA buyers, new-grad RNs, finance report, staffing firms |

## 5. MVP scope: the design-partner slice

Built only after a **build** decision. It reuses the Milestone 1 code already on Loay's laptop, cut down to this list.

**Employer side**
1. Intake (filled by CareTalent on a 20-minute call) → AI-drafted role page with "To confirm" markers → recruiter edits and approves → CareTalent final OK → published.
2. One tracked link per job board.
3. Applicant list with statuses (received, qualified, interview, rejected, hired). Each change emails the candidate.
4. Dashboard: for each role, visits → applicants → qualified, by source, with an honest "Unknown source" row.
5. Optional manual spend entry per board per month.

**Nurse side (Q1 "both sides")**
6. Mobile role page: pay, shift, unit, ratios, team, "a night on this unit," and what the interview covers.
7. 2–3 fit questions: no license blocks the application, other answers only flag it.
8. Apply in about 3 minutes with a resume and no account.
9. Instant confirmation, a private status link and a per-role interview prep guide.

**Findability (the Q3 pain)**
10. Indexable pages with JobPosting structured data, a sitemap and fast mobile loading.

**Internal**
11. Admin: create employers, invite recruiters, review queue, publish.

**Kept in the code but switched off:** XML job feed, conversion pixel, spend CSV import.

**Out of scope:** video or voice intro (v1.1), A/B tests (v1.1), monthly finance report (v1.1), marketplace, resume search, AI matching or scoring, ATS integration, self-serve sign-up, automated bidding, buying media, hospital SSO, license checks, SMS, billing, nurse accounts, and the career-toolkit app (it stays on the marketing site).

## 6. Success measures

- **North star (Q5):** qualified applicants per role per month.
- **Target (Q6):** 2× qualified applicants against each partner's baseline. Cost (−20%) and time-to-hire (−30%) targets apply only where the partner shares spend and ATS dates.
- **Build gate (Q4):** 3 of 4 calls share the pain and 2 hospitals agree to be free design partners on a real role.
- **Pause gate (Q99):** no design partner by Feb 28.
- **By May 2027 (Q9):** 1–2 partners live; a first paid pilot as the stretch goal.

## 7. Timeline

| When | What |
|---|---|
| Dec 20 – Jan 9 | Sasanka's 4 calls with the mockup test; Loay reviews recordings |
| ~Jan 12 | Build, revise or pause |
| Jan 13 – Feb 14 | Design-partner slice (about 25 hours at 5 a week, with Claude agents) |
| Feb – Mar | 1–2 partners live. Ramadan is about Feb 8 – Mar 9: lighter weeks and no calls near sunset |
| Mar 1 / Apr 30 | Pilot employers lined up / paid pilots signed (weekly note #2) |

## 8. Contradictions and risks

1. **"Both sides" vs 5 hours a week.** Two sides double the surface. Mitigation: the nurse side in the MVP is only the role page, prep guide and status link. The career toolkit stays on the website.
2. **The website sells a nurse career toolkit with sign-in and saved profiles,** while the MVP has no nurse accounts and hospitals pay first. Buyers who visit caretalentai.com will see a different product.
3. **The Milestone 1 code already goes well past a mockup.** Risk: building ahead of the evidence again. Mitigation: no new features until the gate; cut M1 down to §5.
4. **The decision rests on 4 calls.** Four is a small sample, so the build gate needs real roles, not just agreement.
5. **ATS double-apply is unknown.** If partners require applicants to apply again in their ATS, some drop out and the numbers look worse.
6. **Time to hire can't be measured** without ATS dates, so it's out of the targets for now.
7. **Legal and IP:** no company, no MOU and no candidate terms yet. All three are needed before a live partner.
8. **Ops load:** about 2–3 hours per partner per week (intake, review, check-ins) has to come from Sasanka and Levon, not Loay.
9. **HubSpot and candidate privacy:** Stephanie is adding HubSpot tracking to the website. The app's applicant pages should stay free of marketing trackers (Q60).
10. **Credentials:** Stephanie asked for the website login. Sharing a password in Slack or email is a risk; use collaborator invites (Q90).
11. **The mockup's look doesn't match the brand guide** (Inter and a different teal). Restyle it before the calls if it's quick (Q46).

## 9. Open decisions (owner)

| # | Decision | Owner |
|---|---|---|
| 1 | Which ATS each partner uses (Q36) | Sasanka, on the calls |
| 2 | Claude plan: Team $150 or Max $100 (Q77) | Sasanka |
| 3 | `jobs.caretalentai.com` for role pages (Q93) | Sasanka |
| 4 | CareTalent GitHub org created (Q52) | Sasanka |
| 5 | MOU with IP assignment; company formation (Q79) | Sasanka |
| 6 | Legal pages: attorney or Termly (Q78) | Sasanka, Kimberly |
| 7 | Prices, and whether the first pilots are free or small paid (Q72, Q73) | Kimberly, Sasanka |
| 8 | Who writes code after Jan 12 (Q97) | Sasanka, Loay |
| 9 | Website message for employers (Q100) | Stephanie, Sasanka |

---

**Approved** by Loay on Dec 20, 2026. Nothing gets built or deployed until the Jan 12 decision.
