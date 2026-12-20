# Feature loops

Every feature of the role-page prototype is a loop: a person starts somewhere, does something, and
can always see the result and get back. A loop is **valid** when every step has a way forward and a
way back, the result shows up wherever it should (on both sides when it crosses), and nothing ends
on a dead end, a blank screen or an error with no message.

`npm run test:loops` checks all of them in a headless browser against a local build that uses the
stand-in database (`NEXT_PUBLIC_PROTO_DB=local`, see `lib/protoDbLocal.ts`). Run it before every
pull request.

| # | Loop | Start | Steps | Must end with |
|---|------|-------|-------|---------------|
| L1 | Browse roles | `/` | Nurse card → ICU Night RN role page → hospital name in the header → `/nurse` → each role → back to the list | All 3 role pages load with pay, shift, unit, ratio, team, "A shift on this unit", interview steps and JobPosting JSON-LD |
| L2 | Apply, happy path | each role page | Apply → yes to every question → details → send | `/nurse/status` shows Received for that role |
| L3 | License stop | apply | No to the license question | Stop message with "See other roles" (goes to `/nurse`) and "Change my answer" (returns to the question) |
| L4 | Soft fit flag | apply | No to a soft question | Not blocked; recruiter list shows the applicant as Flagged |
| L5 | Form errors | details step | Send with fields empty, then fix them | Each error listed; after fixing, the application sends |
| L6 | Status round trip | apply | Recruiter moves the application received → qualified → interview → hired | Nurse status page shows each step's message and the Hired decision |
| L7 | Not moving forward and undo | applicants | Not moving forward, then Undo within 10 s | Status back where it was; nurse page never shows the rejection, which is only saved once the 10 s pass (or at once if the recruiter leaves the page, so it isn't lost) |
| L8 | Review and approve | `/recruiter/review` | Approve locked until all 4 items are confirmed or marked not offered → approve | "Final OK" screen; stays approved after a reload; "Preview as a nurse" opens the role page |
| L9 | Reset | approved review | Reset this demo | Draft shows again with 4 open items; samples back to their first status; your application no longer marked as yours |
| L10 | Tracked link attribution | `/recruiter/links` | Open a board's link → apply | Apply form says the source came from that link; dashboard counts the application under that board; the next application without a link isn't credited to it |
| L11 | Dashboard counts | `/recruiter` | Apply, then mark qualified | Applicants and Qualified each go up by one for that role and board |
| L12 | Find your status again | any page, once you've applied | Home and nurse headers "Your application", nurse and recruiter footers, or "See what the nurse sees" on your row | All open `/nurse/status` |
| L13 | Navigation | every page | Every page links to the other side and back home | No page is a dead end; unknown address shows the not-found page with a way home |
| L14 | Errors | build with `NEXT_PUBLIC_PROTO_DB=offline` | Apply, load applicants, approve, open status | A plain message every time, never a blank screen or a stuck "Loading…" |
