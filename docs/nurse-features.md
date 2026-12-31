# Nurse features, Dec 30, 2026

Asked for by Loay for the clickable prototype. Everything runs in the browser with made-up nurses, jobs and a made-up hospital. No database change, no new package, no AI.

| Feature | Where | How it works for a nurse | What we decided |
|---|---|---|---|
| Roles from your skills | `/nurse/match` | Three steps (where you work, what you're good at, what you want next), then each open role with the skills you have, the ones you could build, and what to check first, such as nights or weekends. Other jobs in the hospital follow. | Plain counting, shown as "4 of 6 skills". Every role stays on the list. It ranks jobs for a nurse, never nurses for a hospital, and the recruiter never sees the answers. |
| Career toolkit | `/nurse/toolkit` | 3-minute guides on how to tackle a skill: three things to do, how to say it in an interview, where to go next. | **Needs validation**, and says so on the page. Career steps only, no clinical instructions. |
| Voice or video resume | apply, "Your details" | No resume? Answer four short questions out loud, up to 3 minutes. Play it, record it again or delete it. | Voice comes before video, and video is optional. See "Where recordings go". |
| Interview prep | `/nurse/{role}/prep` | A tip for each of the hospital's interview steps, five practice questions with sample answers and a private recorder, questions to ask, and a checklist. | Open to everyone, before applying too. |
| Commitment form | apply, after the fit questions | Pay, location, schedule and must-haves on one screen, next to what the hospital promises. One tap to say yes, or tick what you'd like to talk about. | It isn't a contract, and it never blocks. The recruiter's list shows what the nurse wants to talk about. |
| Day-in-the-life video | role page; recruiters add it under Role pages | Six scenes of a shift. | There's no footage, so it's a storyboard marked as a sample. The scenes double as a list of what to film. |
| Assigned prep guide | status page; recruiters send it from Applicants | A short read before the interview, and "I've read it". | One applicant at a time, with None as the default for real picks. New applications start with a sample one, so the page can be seen filled in. |
| Other jobs nurses do here | `/nurse/jobs`, `/nurse/jobs/{job}`; from the open roles, the skills results and the guides | Six jobs in the same hospital, from charge nurse to informatics. Each has a typical day, how it feels next to bedside (pace, how you think, time with people), and what people don't expect. | Added after the first nurse call. Bedside jobs feel much alike to a nurse who has one, so a day in the life helps most with jobs they haven't done. Samples, so nobody can apply. **No nurse in these jobs has checked the days yet.** |
| What it asks of your time | role page; ICU's holidays, floating, night differential and bonus come from the recruiter's review | Start times, time off, holidays, floating, on call and travel, next to the shift. On call is in the commitment form too. | Added after the first nurse call. Once a recruiter approves the ICU draft, their answers show on the nurse page in the same browser. |
| Who you'd report to | role page and the recruiter's draft | The manager's job, background and when you'd meet, then how the team works. | Added after the first nurse call. A role and a background, never a name, so no person is put on a public page. Ask recruiters if they'd publish it. |
| Talk instead of type | `/nurse/talk` | The page asks four questions out loud and fills in the skills steps from the answers, for the nurse to check. | Word matching, no AI. Typing and tapping always work. |

## Where recordings go

- **Voice and video resumes, practice answers:** in the browser tab's memory only. Nothing is uploaded or stored, and the recording is gone when the nurse sends the application, moves on or closes the tab. What gets saved is a line like "Voice resume, 2:14 (not uploaded in this prototype)". The recruiter can't play it.
- **Talking to the site:** we don't record. The browser turns speech into words, and some browsers send the sound to their own speech service to do it. The page says so. When a browser can do it on the device, the page asks for that.

The discovery log (Q25) left voice and video out over bias and legal risk. Before a hospital ever receives recordings, decide who may watch them and when, how long they're kept, what the nurse agrees to, and how a nurse who doesn't record gets the same chance.

## What stays in one browser

Skills answers, checklist ticks, which roles show a video, the guides a recruiter sends, and the answers they confirm on the draft are kept in the browser. A recruiter's change therefore shows on the nurse side of the same browser, not on another device. That needs a database change, which hasn't been made.

## What to ask nurses about the career toolkit

1. Tell me about the last skill a job asked for that you didn't have. What did you do?
2. Open one guide. What would you do this week, if anything?
3. What's missing or wrong for your unit?
4. Where do you go today to learn something like this?
5. Would a hospital sending you this make you more or less likely to go to the interview?

It's worth keeping if most nurses name a real gap without help, and pick a guide they'd use. If they say their educator or a course already covers it, drop it or point there instead.

Also worth asking: could you say how a case manager's day differs from yours after reading that page? What on "What it asks of your time" would make you apply, or stop you? Would you record a voice resume, and what would stop you? Did the commitment form slow you down or settle something?

## Checked facts (Dec 30, 2026)

- TNCC length and four-year verification: ena.org, Trauma Nursing Core Course.
- Essentials of Critical Care Orientation, sold to individuals too: aacn.org.
- Joining Teams in a browser without an account, and the lobby: support.microsoft.com.
- Hospice, six months or less, comfort, where it's given: nia.nih.gov, What Are Palliative Care and Hospice Care?
- Nurses stay accountable for their judgment when they use AI: American Nurses Association position statement.

Everything else in the guides is general career advice and hasn't been reviewed by a nurse.
