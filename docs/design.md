# CareTalent AI: design

v2, Dec 20, 2026. Follows `product-brief.md` (v2) and `discovery-log.md` (Q1–100). Visual identity comes from the **CareTalent AI brand guidelines** (logo, colors, Geist, spacing) that Loay shared on Dec 20. Anything marked **TBD** is undecided; agents ask, they don't fill it in. "Proposed" means not in the brand guide and waiting on Loay's OK.

---

## 1. Experience goals

1. **A nurse knows what the job really is in under 60 seconds on a phone.** Pay, shift, unit, ratios and "a night on this unit" come before any form (Q7, Q22).
2. **Applying takes about 3 minutes, with no account** (Q22, Q56).
3. **No black hole.** Every applicant gets an instant confirmation and an email on each status change, and can check the status any time (Q37).
4. **A recruiter approves a page in under 15 minutes,** and can't publish an invented fact (Q38, Q63).
5. **The dashboard tells the truth:** qualified applicants per role by source, with "Unknown source" shown, never guessed (Q5, Q49).
6. **The pages can be found** by search engines and job aggregators (Q27).

## 2. Visual identity (from the brand guidelines)

- **Logo:** the mark (a figure with raised arms in a circle, on the teal-to-violet gradient) plus the wordmark "CareTalent" in navy with "AI" in the gradient.
  - The horizontal logo goes in the app header, at 120 px wide or more. Below 120 px, use the mark alone, at 24 px or more.
  - On dark fills, use the all-white logo. Never recolor, stretch, add effects, or place the full-color mark on teal, blue or violet.
  - Clear space on every side is at least the height of the "C".
- **Role pages:** the **hospital's** logo and name lead. CareTalent appears only as a "Powered by" footer with the horizontal logo at 120 px or more (Q42). The mark is never set beside "CareTalent AI" typed in another font.
- **Files:** `public/caretalent-logo.png` is the full-color horizontal logo from the brand guidelines document, and `app/icon.png` (browser tab icon) is its mark. Swap in the SVGs from Stephanie's Logos folder when they're at hand.
- **Imagery:** flat brand illustrations, never stock photos. Use them in empty states and on the marketing-facing admin login only. The drawings in `components/proto/Art.tsx` were made for the prototype and can be swapped for the brand's own. Role pages show the hospital's logo, and the recruiter may drop in a unit photo later (TBD, v1.1).
- **Theme** (Dec 30, after the brand guide and caretalentai.com), the same on the nurse and recruiter pages:
  - A soft teal and violet wash behind each page's heading, fading into off-white. It's a tint of the brand teal and violet, weak enough that slate text on it keeps 4.5:1.
  - The brand gradient as an accent only: a few words of a landing headline, a short bar under a page title, the line on top of the pay block, progress bars, and the line that closes every page.
  - Near-black navy blocks for the few things that matter most: pay on a role page, and the video screen.
  - Small uppercase labels in deep teal on white, and icons in deep teal on pale teal tiles.
  - "Sample" and "Idea we're testing" are pale teal tags. Amber is kept for things that need attention.
  - The buttons stay solid royal blue with 12 px corners, as in the brand guide. The company site uses gradient pills.
- **Voice:** plain, honest and second person. The nurse side doesn't use "recruiting" hype. Sentence case for headings and buttons.

## 3. Design tokens

Put these in `lib/tokens.css` as CSS custom properties, mapped into Tailwind's theme. Values come from the brand guide unless marked proposed.

### 3.1 Color

| Token | Hex | Use | Checked contrast |
|---|---|---|---|
| `--ct-primary` | #364AE2 | Buttons, links, focus ring, key highlights | White on it 6.5:1 ✓ |
| `--ct-primary-hover` | #2563EB | Button hover (gradient blue) | White on it 5.2:1 ✓ |
| `--ct-teal` | #00B4A6 | Large color blocks, illustration, small labels on navy (7.1:1). **Never text on white** | 2.6:1 on white ✗ (text not allowed) |
| `--ct-teal-deep` | #008075 | Small labels and icons **on white only** | 4.8:1 on white ✓; 4.5:1 on off-white ✗ (use on white); icons on pale teal 4.3:1 ✓ (3:1 needed) |
| `--ct-violet` | #7C3AED | End of the gradient; rare accent | 5.7:1 on white ✓ |
| `--ct-indigo` | #5B4BDB | Gradient step | — |
| `--ct-teal-pale` | #DEF7F5 | Callouts, card tints, section bands | Slate text on it 5.4:1 ✓ |
| `--ct-ink` | #0E1225 | Body text and headings | 18.6:1 on white ✓ |
| `--ct-slate` | #566376 | Secondary text, captions | 6.1:1 on white, 5.6:1 on off-white ✓ |
| `--ct-bg` | #F4F6FA | Page background | — |
| `--ct-border` | #DEE2ED | Borders, dividers, table lines (decoration only) | — |
| `--ct-surface` | #FFFFFF | Cards, forms | — |
| `--ct-gradient` | linear-gradient(90deg, #00B4A6, #2563EB, #5B4BDB, #7C3AED) | Thin highlight bars, hero band on admin login, the "AI" in the logo. Never behind body text | — |
| `--ct-gradient-text` | linear-gradient(90deg, #008075, #2563EB, #5B4BDB, #7C3AED) | Accent words in an h1 only. It starts at deep teal, because teal is too light to read | 3:1 or more on the wash (28 px and up) ✓ |

**Status colors (proposed, not in the brand guide):**

| Token | Text | Background | Use |
|---|---|---|---|
| `--ct-danger` | #B42318 | #FEF3F2 | Required license failed, errors (6.6:1 on white) |
| `--ct-warning` | #8A5A00 | #FFF4E0 | "To confirm" markers (5.4:1 on its background) |
| `--ct-success` | #027A48 | #ECFDF3 | Published, sent, hired (5.4:1 on white) |

Status never relies on color alone. Each has an icon and a word.

### 3.2 Type

**Geist** for everything (Google Fonts), with **Arial** as the fallback. Geist Mono only for codes, table figures, tracked-link URLs and small uppercase labels.

| Token | Size / line | Weight |
|---|---|---|
| `display` | 48 / 52 | 600 (admin login only) |
| `h1` | 36 / 42 | 600 (desktop); 28 / 34 on phones |
| `h2` | 28 / 34 | 600; 20 / 28 on phones and in cards |
| `h3` | 20 / 28 | 600 |
| `body` | 16 / 24 | 400 |
| `small` | 14 / 20 | 400 |
| `caption` | 12 / 16 | 500 |

The phone size for h1 is proposed, because the guide gives desktop sizes only. Section headings (h2) step down to the guide's Heading 3 size, 20 / 28, on phones and inside cards. Small headings inside a card use the body size, 16 / 24, at 600.

### 3.3 Shape, spacing, elevation

- **Radius:** 12 px for cards, buttons, inputs and images. Pills are fully rounded, for tags and status chips.
- **Spacing scale:** 4, 8, 16, 24, 32, 48 px. No other values.
- **Elevation (proposed):** a 1 px `--ct-border` line by default. One soft shadow (`0 1px 2px rgba(14,18,37,.06), 0 4px 12px rgba(14,18,37,.06)`) for popovers and sticky apply bars only. Primary buttons, and cards under the pointer, get a light royal blue one (`--ct-lift`).
- **Touch targets:** at least 44×44 px.

## 4. Site map

```
Public (no login), our domain for the MVP: jobs.caretalentai.com (TBD, Q93)
├─ /{hospital}                     open roles at this hospital
├─ /{hospital}/{role}              role page (indexable, JobPosting data)
├─ /{hospital}/{role}/apply        fit questions → details → resume
├─ /{hospital}/{role}/apply/done   confirmation + prep guide link
├─ /t/{code}                       tracked link → role page (no screen)
├─ /a/{token}                      applicant status + prep guide
├─ /a/expired                      ask for a new link
└─ /privacy, /terms                legal pages (required before launch)

Recruiter app (login) /app
├─ /app/login
├─ /app                            dashboard
├─ /app/jobs                       roles list
├─ /app/jobs/new                   intake form
├─ /app/jobs/{id}/page             review AI draft → approve
├─ /app/jobs/{id}/links            tracked link per board
├─ /app/jobs/{id}/applicants       list + detail drawer
├─ /app/spend                      optional monthly spend
└─ /app/settings                   team, hospital profile, export

CareTalent admin (login + 2FA) /admin
├─ /admin/employers                create employer, invite users
├─ /admin/review                   final OK queue → publish / send back
└─ /admin/health                   outbox, worker heartbeat, funnel
```

Switched off in the MVP: `/feeds/{hospital}.xml`, the pixel slot and the spend CSV import. Their routes exist behind feature flags (`plan.md` §2).

**Nurse pages added to the prototype on Dec 30, 2026** (`nurse-features.md`): `/nurse/match` and `/nurse/talk` (roles from your skills), `/nurse/jobs/{job}` (a typical day in the hospital's other jobs), `/nurse/toolkit/{skill}` (career toolkit), `/nurse/{role}/prep` (interview prep), `/nurse/guides/{guide}` (guides a recruiter can send) and `/nurse/sample` (a sample application). Anything made up for the prototype carries a "Sample" chip, and anything not validated carries "Idea we're testing".

**The prototype is published as two sites** (`scripts/build-site.sh`). Nurses get the main address: role pages, apply and status, with no link to the recruiter side and no recruiter pages in the build. The team's copy, with the start page, both views and `/v1`, is under `/team`. Nurse pages look the same in both and never link to the recruiter view.

## 5. User journeys

**J1. Nurse applies (phone)**
1. A board ad opens `/t/{code}`, which records the source and redirects to the role page.
2. The role page shows its sections (§6.1) and a sticky "Check if you fit · 3 min" bar.
3. Fit questions come one per screen. With no license the applicant is blocked, gets a kind explanation and a link to the hospital's other roles. Other answers only flag the application.
4. Details: name, email, phone, license state and number, resume (PDF or DOCX, up to 5 MB), and terms consent.
5. The done screen shows what happens next, an "update within 24 hours" promise, a prep-guide button and the private status link. The same content goes out by email.
6. Status emails follow on every change, plus a "still reviewing" note on day 5.

**J2. Recruiter approves a role page (desktop)**
1. The recruiter opens the invite email, signs in by magic link or Google/Microsoft, and lands on the dashboard.
2. Under Roles they open "Ready for your review" and see the AI draft with "To confirm" chips (the RN mockup's main screen).
3. They edit inline. **Approve** stays disabled while any chip remains, and the button says how many are left.
4. **Approve and send for final OK** shows a "CareTalent is reviewing" state with the 3-step progress.
5. After publication the recruiter gets an email, the Links tab offers a tracked link per board to copy, and the dashboard row appears.

**J3. Recruiter works applicants**
1. The applicants list shows name, source, fit (passed or flagged), status and days since update.
2. A drawer shows the fit answers, a resume button (opens a 10-minute link and is logged) and status buttons.
3. Rejected has a 10-second undo toast.
4. Each status change shows "Email sent to {first name}."

**J4. CareTalent final OK**
1. The review queue lists pages with recruiter-approved state.
2. A side-by-side view shows the draft, intake facts, flags and edits.
3. **Publish** or **Send back with note.**

**J5. Lost status link:** `/a/expired` asks for an email and always says "If we found an application, we've emailed a new link."

## 6. Screens

### 6.1 Role page (public, mobile-first)
Order (Q25):
1. Header: hospital logo, role title, location, unit.
2. Pay block: the range in h2, plus confirmed differentials and bonuses only.
3. Facts grid: shift and schedule, unit, nurse-to-patient ratio, team on shift. Two columns at 640 px and up.
4. "A night (or day) on this unit": short paragraphs. In the prototype, "What it asks of your time" and "Who you'd report to" follow (Dec 30).
5. "What the interview looks like": steps and how long each takes.
6. "Before you apply": the fit questions shown openly, with which one is required.
7. A sticky apply bar on phones and an inline button on desktop.
8. Footer: other open roles, "Powered by CareTalent AI," privacy and terms.

No "To confirm" markers ever show on a public page; the server refuses to publish while any remain.

### 6.2 Apply flow
One question or group per screen on phones, with a progress bar in `--ct-gradient` (decoration) and a step count in text ("Step 2 of 4"). Back keeps answers. Errors appear inline under the field, and on submit a summary at the top links to each error.

### 6.3 Done and status page
- A status timeline: Received → Reviewed → Interview → Decision, with dates.
- The prep guide: what the interview covers, practice questions, what to bring, and the first 90 days.
- "Wrong email? Withdraw application," which reaches the recruiter through the outbox.

### 6.4 Recruiter dashboard
For each open role, a row: visits → applicants → qualified, by source, as small stacked counts plus a "qualified this month vs baseline" figure (Q5, Q6). An "Unknown source" row is always shown when it isn't zero. Spend columns appear only when spend has been entered. Filters: role, month. No charts with more than 5 series.

### 6.5 Page review
The RN mockup layout: draft on the left, a review panel on the right (changes count, note to the reviewer, Approve, Preview as applicant), and a "What the AI used" note. Restyle it to these tokens (Q46).

### 6.6 Links, applicants, spend, settings
Plain tables on `--ct-surface` with `--ct-border` lines, copy buttons for links, and CSV export (logged) in settings.

### 6.7 Admin
Dense tables, a review queue and the health page. Admin routes require two-factor sign-in.

## 7. Components (shadcn/ui, restyled with the tokens)

Button (primary, secondary outline, ghost, danger), Input, Textarea, Select, Radio card (for fit questions), File drop (resume), Stepper, Sticky action bar, Card, Facts grid, Status chip, To-confirm chip, Toast with undo, Drawer, Table, Empty state (illustration + one sentence + one action), Banner (info, warning, error), Skeleton, Copy field (Geist Mono URL plus a copy button with an "aria-live" "Copied").

## 8. Responsive behavior

- **Breakpoints:** 0–639 (phone), 640–1023 (tablet), 1024+ (desktop).
- **Public pages:** single column on phones, max text width 680 px, sticky apply bar on phones only.
- **Recruiter app:** a left nav at 1024+ and a top bar with a menu below that. Tables scroll sideways inside their box on small screens, with the name column pinned.
- **Nothing depends on hover.**

## 9. Accessibility (WCAG 2.1 AA, Q44)

- Contrast as in §3.1. Teal (#00B4A6) and bright logo teal never carry text on white.
- Real `<button>`, `<a>`, `<label>` and `<input>`. Every field has a visible label, and errors are tied to their field with `aria-describedby`.
- A visible focus ring: 2 px `--ct-primary` plus a 2 px white offset.
- "Skip to content" on every page, hidden until someone presses Tab, and one `h1` per page.
- Status changes announced through `aria-live="polite"`.
- Movement respects `prefers-reduced-motion`.
- The resume upload works without drag and drop.
- Time limits: none on the apply flow.

## 10. States

| Screen | Empty | Loading | Error | Success |
|---|---|---|---|---|
| Role page | Closed job: "This position has been filled" + other roles | Server-rendered, no spinner | Database down: cached page + "Applying is paused for a few minutes" | — |
| Apply | — | Button shows "Sending…" and is disabled while its request runs | Inline field errors; upload too big; network error with retry that keeps answers | Done screen + email |
| Status page | — | Skeleton timeline | Expired link → /a/expired | Timeline |
| Dashboard | No published role yet: illustration + "Publish your first role page" | Skeleton rows | Banner "Couldn't load numbers, try again" | — |
| Page review | Draft not ready: "Drafting… usually under a minute" | Skeleton | AI down: "Write it yourself" with empty sections | "Sent for final OK" |
| Applicants | "No applicants yet. Share your tracked links" + link to Links | Skeleton | Banner | Toast "Email sent to {name}" |
| Admin review | "Nothing waiting" | Skeleton | Banner | "Published" toast |

## 11. UI and UX acceptance criteria

1. Every color pair in the build appears in §3.1 or is checked at 4.5:1 or more (3:1 for 24 px+ text). CI runs axe on the 5 key screens with zero serious violations.
2. A role page renders its first viewport (title, pay, shift) on a 360 px wide phone without horizontal scroll.
3. A tester finishes the apply flow on a phone in 3 minutes or less with a prepared resume.
4. Approve can't be pressed while any "To confirm" chip remains, and the server refuses it too.
5. No public page shows a "To confirm" marker or the word "TBD."
6. Every status change shows a confirmation in the UI within 1 second and puts an email in the outbox.
7. The dashboard always shows "Unknown source" when it isn't zero.
8. All touch targets are 44 px or more, with a visible focus ring on every interactive element.
9. Logos follow the brand rules (minimum sizes, white version on dark fills).
10. Every empty, loading and error state in §10 exists and is reachable in a test.
11. Every page uses only the spacing scale and the 12 px radius (lint rule or review).
12. Role pages carry valid JobPosting structured data, checked by a unit test against schema.org's required fields.

## 12. TBD

1. App domain (Q93).
2. Phone heading sizes and status colors (proposed above, awaiting Loay's OK).
3. Unit photos on role pages (v1.1).
4. The hospital's own colors on its pages (out of the MVP).
5. Illustration set: which files from the brand's Logos and illustration folders are available to the app.
