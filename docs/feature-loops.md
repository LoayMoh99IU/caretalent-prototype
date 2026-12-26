# Feature loops

Every feature of the role-page prototype is a loop: a person starts somewhere, does something, and
can always see the result and get back. A loop is **valid** when every step has a way forward and a
way back, the result shows up wherever it should (on both sides when it crosses), and nothing ends
on a dead end, a blank screen or an error with no message.

`npm run test:loops` checks all of them in a headless browser against local builds of the two sites
as they're published (`scripts/build-site.sh`), using the stand-in database
(`NEXT_PUBLIC_PROTO_DB=local`, see `lib/protoDbLocal.ts`). Run it before every pull request.

Addresses in the table are in the team's copy (`/team/...`) unless they say "nurse site", which is the
main address. L1 (from the list on), L2, L3, L5 and L14's nurse steps run on both.

| # | Loop | Start | Steps | Must end with |
|---|------|-------|-------|---------------|
| L1 | Browse roles | the team's start page, then the nurse site | Nurse card → ICU Night RN role page → hospital name in the header → `/nurse` → each role → back to the list | All 3 role pages load with pay, shift, unit, ratio, team, "A shift on this unit", interview steps and JobPosting JSON-LD |
| L2 | Apply, happy path | each role page | Apply → yes to every question → details → send | `/nurse/status` shows Received for that role |
| L3 | License stop | apply | No to the license question | Stop message with "See other roles" (goes to `/nurse`) and "Change my answer" (returns to the question) |
| L4 | Soft fit flag | apply | No to a soft question | Not blocked; recruiter list shows the applicant as Flagged |
| L5 | Form errors | details step | Send with fields empty, then fix them | Each error listed; after fixing, the application sends |
| L6 | Status round trip | apply | Recruiter moves the application received → qualified → interview → hired | Nurse status page shows each step's message and the Hired decision |
| L7 | Not moving forward and undo | applicants | Not moving forward, then Undo within 10 s | Status back where it was; nurse page never shows the rejection, which is only saved once the 10 s pass (or at once if the recruiter leaves the page, so it isn't lost) |
| L8 | Review and approve | `/recruiter/review` | Approve locked until all 4 items are confirmed or marked not offered → approve | "Final OK" screen; stays approved after a reload; "Preview as a nurse" opens the role page |
| L9 | Reset | approved review | Reset this demo | Draft shows again with 4 open items; samples back to their first status; your application no longer marked as yours |
| L10 | Tracked link attribution | `/recruiter/links` | Open a board's link, which goes to the nurse site → apply there | Every board link opens the nurse site, never the team's copy; apply form says the source came from that link; the team's dashboard counts the application under that board; the next application without a link isn't credited to it |
| L11 | Dashboard counts | `/recruiter` | Apply, then mark qualified | Applicants and Qualified each go up by one for that role and board |
| L12 | Find your status again | any page, once you've applied | "Your application" in the team start page's and nurse headers, the nurse and recruiter footers, or "See what the nurse sees" on your row (recruiter side, team's copy only) | All open `/nurse/status` |
| L13 | Navigation | every page of both sites | Nurse pages lead to the open roles (`/nurse`) and link only to nurse pages; recruiter pages link home and to the nurse side; the team's start page links to both sides | No page is a dead end; an unknown address in either site shows the nurse site's not-found page with a way to the open roles |
| L14 | Errors | build with `NEXT_PUBLIC_PROTO_DB=offline` | Apply, load applicants, approve, open status | A plain message every time, never a blank screen or a stuck "Loading…" |
| L15 | Nurse-only site | nurse site, `/` and `/nurse`, with an application sent | Follow every link; type `/recruiter`, `/recruiter/applicants`, `/recruiter/review`, `/recruiter/links`, `/v1`, `/standalone.html`; read the built files; apply on the nurse site and have the recruiter move it to Interview in the team's copy | No link or mention leads to the recruiter view; the typed addresses answer 404 with a way to the open roles and no applicant names; no recruiter page in the build; the nurse site's status page shows Interview |
| L16 | Skip to content | every page of both sites, phone and desktop | Load the page; press Tab; press Enter, then Tab again; tap through from the roles to an application and its status; count headings | The link can't be seen until the first Tab, also after a tap to a new page or a sent form; then it shows, and following it moves on into the page's content; one `h1` and one `main` per page (`design.md` §9) |
| L17 | Brand | every nurse and recruiter screen (not `/v1`) at 390 px and 1280 px, with its errors, toasts and finished states | Compare what the browser computed with `design.md` §2 and §3 | Logo loads, isn't stretched and is 120 px or wider; Geist, then Arial, with Geist Mono for codes, table figures and small labels; every text, background and border color is in the palette; h1 and h2 sizes as in §3.2; 12 px radius and pill chips; text contrast 4.5:1 or more. The browser's own checkbox and "Choose file" button aren't checked |
