// Content and rules for the nurse features asked for on Dec 30, 2026: roles from your skills,
// the career toolkit and interview prep. See docs/nurse-features.md.
//
// The rules are plain counting, with no AI: a role lists the skills its unit uses, and the page says how
// many of them the nurse ticked. A nurse's answers stay in this browser and never reach the hospital.
// The hospital, roles and tips are sample content. Course facts were checked on Dec 30, 2026 (see the doc).
import { HOSPITAL, Role } from "./demo";

export const SKILLS = {
  vent: "Ventilator care",
  drips: "Titrating drips",
  rhythm: "Reading heart rhythms",
  rapid: "Acting fast when a patient gets worse",
  triage: "Triage",
  trauma: "Trauma care",
  iv: "IV starts and blood draws",
  postop: "Post-op care",
  pain: "Pain management",
  wound: "Wound care",
  older: "Caring for older adults",
  endoflife: "End-of-life care",
  prioritize: "Managing several patients at once",
  handoff: "Clear handoffs",
  family: "Talking with families",
  discharge: "Discharge planning",
  precept: "Precepting or teaching",
  charge: "Leading a shift",
  ehr: "Electronic charting",
  teams: "Video calls, such as Teams or Zoom",
  sheets: "Spreadsheets",
  ai: "AI assistants, such as ChatGPT or Gemini",
} as const;
export type SkillId = keyof typeof SKILLS;

export const SKILL_GROUPS: { title: string; skills: SkillId[] }[] = [
  { title: "At the bedside", skills: ["vent", "drips", "rhythm", "rapid", "triage", "trauma", "iv", "postop", "pain", "wound", "older", "endoflife"] },
  { title: "With people", skills: ["prioritize", "handoff", "family", "discharge", "precept", "charge"] },
  { title: "With computers", skills: ["ehr", "teams", "sheets", "ai"] },
];

// Where a nurse works now, with the skills we tick for them to check.
export const UNITS = {
  icu: { label: "ICU", preset: ["vent", "drips", "rhythm", "rapid", "handoff", "family"] },
  ed: { label: "Emergency", preset: ["triage", "trauma", "iv", "rapid", "prioritize", "handoff"] },
  stepdown: { label: "Step-down or telemetry", preset: ["rhythm", "rapid", "prioritize", "handoff"] },
  medsurg: { label: "Med-surg", preset: ["postop", "pain", "wound", "prioritize", "handoff", "discharge"] },
  longterm: { label: "Long-term care or hospice", preset: ["older", "endoflife", "wound", "pain", "family"] },
  clinic: { label: "Clinic or outpatient", preset: ["iv", "ehr", "family"] },
  other: { label: "Somewhere else, or just starting", preset: [] },
} as const satisfies Record<string, { label: string; preset: readonly SkillId[] }>;
export type UnitId = keyof typeof UNITS;

export const YEARS = { under1: "Less than 1 year", "1to2": "1 to 2 years", "3to5": "3 to 5 years", "6plus": "6 years or more" } as const;
export type YearsId = keyof typeof YEARS;

export const WANTS = {
  days: "Days, not nights",
  nights: "Nights",
  weekends: "Fewer weekends",
} as const;
export type WantId = keyof typeof WANTS;

export const GOALS = {
  bedside: "Stay at the bedside",
  specialty: "Try a new unit",
  lead: "Lead a team",
  off: "Leave the bedside",
  unsure: "I'm not sure yet",
} as const;
export type GoalId = keyof typeof GOALS;

export type Profile = { unit: UnitId; years: YearsId; skills: SkillId[]; goal: GoalId; wants: WantId[] };

// ---- open roles ------------------------------------------------------------
type RoleMatch = {
  skills: SkillId[]; // what this unit uses, shown on the role page too
  experience: { units: UnitId[]; ask: string } | null; // the role's own fit question about experience, if it has one
  shift: "nights" | "rotating";
  weekends: string;
};
export const ROLE_MATCH: Record<string, RoleMatch> = {
  "icu-night-rn": {
    skills: ["vent", "drips", "rhythm", "rapid", "handoff", "family"],
    experience: { units: ["icu"], ask: "1 year of ICU experience" },
    shift: "nights",
    weekends: "every third weekend",
  },
  "ed-rn": {
    skills: ["triage", "trauma", "iv", "rapid", "prioritize", "family"],
    experience: { units: ["ed", "icu", "stepdown", "medsurg"], ask: "1 year of emergency or acute care experience" },
    shift: "rotating",
    weekends: "every other weekend",
  },
  "med-surg-night-rn": {
    skills: ["postop", "pain", "wound", "prioritize", "handoff", "older"],
    experience: null,
    shift: "nights",
    weekends: "every third weekend",
  },
};

export type Match = { have: SkillId[]; build: SkillId[]; checks: string[] };

export function matchRole(slug: string, p: Profile): Match {
  const m = ROLE_MATCH[slug];
  const checks: string[] = [];
  if (p.goal === "off") checks.push("This is a bedside role, and you'd like to leave the bedside.");
  if (p.wants.includes("days") && !p.wants.includes("nights")) {
    if (m.shift === "nights") checks.push("This is a night role, and you'd like days.");
    if (m.shift === "rotating") checks.push("Shifts rotate between days and evenings.");
  }
  if (p.wants.includes("nights") && !p.wants.includes("days") && m.shift === "rotating") checks.push("This role rotates days and evenings, and you'd like nights.");
  if (p.wants.includes("weekends")) checks.push(`You'd work ${m.weekends}.`);
  if (m.experience && (p.years === "under1" || !m.experience.units.includes(p.unit))) {
    checks.push(`They'll ask about ${m.experience.ask}. You can still apply without it.`);
  }
  return { have: m.skills.filter((s) => p.skills.includes(s)), build: m.skills.filter((s) => !p.skills.includes(s)), checks };
}

// Most skills in common first; roles with the same number keep the order of the open roles list. None is hidden.
export function rankRoles(roles: Role[], p: Profile) {
  return roles.map((r) => ({ role: r, match: matchRole(r.slug, p) })).sort((a, b) => b.match.have.length - a.match.have.length);
}

// ---- other jobs in the same hospital -------------------------------------------
// Jobs away from the open roles list, in the same made-up hospital, that a nurse may not know about.
// Each says what a day is like, how it feels next to bedside, and what people don't expect (/nurse/jobs).
// The days are samples and no nurse in these jobs has checked them yet.
// The database takes applications for the three open roles only, so nobody can apply to these here.
export type Path = {
  id: string; title: string; what: string; schedule: string; skills: SkillId[]; bedside: boolean; stepUp: boolean;
  day: { time: string; text: string }[];
  feel: { pace: string; head: string; people: string };
  surprise: string[];
};
export const FEEL: { id: keyof Path["feel"]; label: string }[] = [
  { id: "pace", label: "Pace" },
  { id: "head", label: "How you think" },
  { id: "people", label: "Time with people" },
];
export const PATHS: Path[] = [
  {
    id: "charge", title: "Charge nurse", what: "Runs the shift: assignments, admissions and backup for the team.", schedule: "Same shifts as the unit, every third weekend.", skills: ["prioritize", "handoff", "rapid", "precept", "charge"], bedside: true, stepUp: true,
    day: [
      { time: "Start", text: "You hear what the last shift is worried about, then split the patients between the nurses." },
      { time: "First hours", text: "You find beds for admissions, join rounds and help whoever is falling behind." },
      { time: "Midway", text: "You cover breaks, talk to an upset family and stand by a nurse whose patient is getting worse." },
      { time: "End", text: "You plan staffing for the next shift and hand over the whole unit." },
    ],
    feel: {
      pace: "Just as fast, but the interruptions are about the whole unit, not your own patients.",
      head: "You decide who goes where, often before you have all the facts.",
      people: "More time with nurses, doctors and bed managers than with any one patient.",
    },
    surprise: ["You may still take patients when the unit is short.", "You lead people who were your peers last week."],
  },
  {
    id: "manager", title: "Nurse manager", what: "Leads a unit: hiring, schedules, budget and quality.", schedule: "Weekdays, and on call by phone one week in four.", skills: ["charge", "precept", "family", "sheets", "teams", "ai"], bedside: false, stepUp: true,
    day: [
      { time: "8 AM", text: "You walk the unit, then join the hospital's morning call." },
      { time: "10 AM", text: "An interview, a schedule with two holes in it and a full inbox." },
      { time: "1 PM", text: "Meetings about the budget and the unit's quality numbers." },
      { time: "4 PM", text: "A hard talk with one nurse and a thank-you to another, before the night team comes in." },
    ],
    feel: {
      pace: "Meetings back to back, broken up by whatever went wrong that day.",
      head: "People, numbers and plans. Problems take weeks to fix, not minutes.",
      people: "Your staff come first. You can go days without caring for a patient.",
    },
    surprise: ["Some nights you answer the phone at home.", "A lot of the day is email and spreadsheets."],
  },
  {
    id: "case", title: "Case manager", what: "Plans safe discharges and lines up the care that comes after.", schedule: "Weekdays, and one weekend in eight.", skills: ["discharge", "family", "older", "ehr", "teams"], bedside: false, stepUp: false,
    day: [
      { time: "8 AM", text: "You read charts and work out who could go home in the next two days." },
      { time: "10 AM", text: "Rounds with doctors, social workers and therapists. You speak up for what happens after the hospital." },
      { time: "1 PM", text: "Calls with insurers, nursing homes and equipment companies." },
      { time: "3 PM", text: "You sit down with a family and go through how things will work at home." },
    ],
    feel: {
      pace: "Steadier, with deadlines instead of alarms.",
      head: "You read, compare and negotiate, and you think days ahead.",
      people: "Longer talks with patients and families, and no hands-on care.",
    },
    surprise: ["You can spend hours on the phone, much of it on hold.", "A plan you built for days can fall through in an hour."],
  },
  {
    id: "clinic", title: "Clinic nurse", what: "Sees patients who come in for planned visits, and helps them between visits.", schedule: "Weekdays, 8 AM to 5 PM.", skills: ["family", "ehr", "iv", "prioritize", "teams"], bedside: false, stepUp: false,
    day: [
      { time: "8 AM", text: "You get the rooms ready and look over who's coming in." },
      { time: "9 AM", text: "A new patient every 20 minutes: vital signs, questions, a blood draw or an injection." },
      { time: "1 PM", text: "You call people back about results and refills." },
      { time: "3 PM", text: "You sit with someone who has a new diagnosis and go through what to do at home." },
    ],
    feel: {
      pace: "Short visits, one after another, and the day usually ends on time.",
      head: "Less about the next ten minutes, more about the next six months.",
      people: "You see the same patients again, and you teach far more.",
    },
    surprise: ["Calls and messages can take half the day.", "You see fewer emergencies, so some skills fade unless you keep them up."],
  },
  {
    id: "educator", title: "Nurse educator", what: "Trains new nurses and keeps the team's skills current.", schedule: "Weekdays, with some evenings for night staff.", skills: ["precept", "handoff", "rapid", "teams", "ehr"], bedside: false, stepUp: true,
    day: [
      { time: "8 AM", text: "You check on new nurses and their preceptors on the units." },
      { time: "10 AM", text: "You teach a class for 12 nurses." },
      { time: "1 PM", text: "You rewrite a lesson because a policy changed." },
      { time: "3 PM", text: "You watch a nurse practice a new skill and sign it off." },
    ],
    feel: {
      pace: "Planned ahead, with busy weeks when a new group starts.",
      head: "You break down things you do without thinking, so someone else can learn them.",
      people: "You help patients through the nurses you teach.",
    },
    surprise: ["Some classes are at 6 AM or in the evening.", "Much of the job is preparing, keeping records and reminding people to finish."],
  },
  {
    id: "informatics", title: "Informatics nurse", what: "Makes charting and other systems work for the people who use them.", schedule: "Weekdays, and a few launch weekends a year.", skills: ["ehr", "precept", "sheets", "teams", "ai"], bedside: false, stepUp: false,
    day: [
      { time: "8 AM", text: "You read what nurses reported about the charting system overnight." },
      { time: "10 AM", text: "You sit with a nurse on the unit and watch where the screens slow them down." },
      { time: "1 PM", text: "You test a change with the software team." },
      { time: "3 PM", text: "You show a unit what will look different tomorrow." },
    ],
    feel: {
      pace: "Project work, mostly at a desk. Quiet weeks, then a busy one when something new goes live.",
      head: "You look for patterns and ask why a step is there at all.",
      people: "Nurses on one side, software people on the other, and you translate.",
    },
    surprise: ["When a system goes live, you may work early, late or on a weekend.", "A change that looks like a minute's work can take months to approve."],
  },
];
export const pathById = (id: string) => PATHS.find((p) => p.id === id);
export function suggestPaths(p: Profile) {
  const fits = (x: Path) => (p.goal === "off" && !x.bedside) || (p.goal === "lead" && x.stepUp);
  return PATHS.filter((x) => p.goal !== "off" || !x.bedside)
    .map((path) => ({ path, have: path.skills.filter((s) => p.skills.includes(s)), build: path.skills.filter((s) => !p.skills.includes(s)) }))
    .sort((a, b) => Number(fits(b.path)) - Number(fits(a.path)) || b.have.length - a.have.length)
    .slice(0, 3);
}

// ---- career toolkit ----------------------------------------------------------
// An idea to validate: 3-minute reads on how to tackle a skill. Career steps only, never clinical instructions.
export type Guide = { skill: SkillId; title: string; why: string; steps: { do: string; how: string }[]; say: string; next: string };
export const GUIDES: Guide[] = [
  {
    skill: "vent", title: "Get started with ventilator care",
    why: "ICU roles list it, and most nurses learn it on the job. Hospitals want to see that you've started and know what you don't know yet.",
    steps: [
      { do: "Ask to shadow", how: "Ask your manager for a few hours in your hospital's ICU. Follow one nurse and one respiratory therapist." },
      { do: "Write down what you see", how: "Note what the nurse checks, what the respiratory therapist handles, and when each calls the other." },
      { do: "Ask about orientation", how: "In the interview, ask how many weeks you'd be paired with a preceptor and who decides when you're ready." },
    ],
    say: "I haven't managed ventilators on my own. I've shadowed in our ICU, and I'd want a full orientation with a preceptor before I take those patients.",
    next: "AACN, the critical care nurses' association, sells an online course for nurses moving into intensive care, called Essentials of Critical Care Orientation. Ask the hospital if it's part of their orientation before you pay for it.",
  },
  {
    skill: "drips", title: "Get ready to titrate drips",
    why: "Critical care units use them every shift. New ICU nurses learn their hospital's own protocols, so nobody expects you to arrive knowing them.",
    steps: [
      { do: "List what you've done", how: "Write down the infusions you've run, on which unit, and whether you adjusted them or only monitored." },
      { do: "Shadow a shift", how: "Ask an ICU nurse to talk you through how they follow a titration order and what they chart." },
      { do: "Ask how it's taught", how: "In the interview, ask how new nurses are checked off and who double-checks with you." },
    ],
    say: "I've run infusions on my unit but haven't titrated on my own. I'd follow your protocols and ask for a second check until I'm signed off.",
    next: "Your hospital's own infusion protocols and its critical care educator are the best place to start.",
  },
  {
    skill: "rhythm", title: "Read heart rhythms with confidence",
    why: "It opens telemetry, step-down, ICU and emergency roles.",
    steps: [
      { do: "Take your hospital's class", how: "Many hospitals run a basic rhythm course. Ask your unit educator when the next one is." },
      { do: "Practice a little every shift", how: "Read one strip, say what you see out loud, then check it with a telemetry nurse or monitor tech." },
      { do: "Keep the proof", how: "Save the class certificate or the date you passed, so you can put it on your resume." },
    ],
    say: "I passed our basic rhythm class this fall, and I check a strip with our telemetry nurse most shifts.",
    next: "Your unit educator or your hospital's learning site will know which class counts.",
  },
  {
    skill: "triage", title: "Move toward triage",
    why: "Emergency departments usually teach triage after you've worked in the department, so interviewers look for how you set priorities.",
    steps: [
      { do: "Collect two examples", how: "Think of two times you had to decide who came first. Write down what you noticed and what you did." },
      { do: "Sit with a triage nurse", how: "Ask to watch for an hour. Listen to the questions they ask first." },
      { do: "Ask how they teach it", how: "In the interview, ask when new nurses start triage and what training comes before it." },
    ],
    say: "I haven't worked triage. On my unit I decide who to see first every shift, and I can walk you through one night when I had to change my plan.",
    next: "ENA, the emergency nurses' association, has education on emergency nursing and triage.",
  },
  {
    skill: "trauma", title: "Get your TNCC",
    why: "TNCC is the Trauma Nursing Core Course from ENA, the emergency nurses' association. Some emergency roles give you a few months after hiring to finish it.",
    steps: [
      { do: "Ask who pays", how: "Ask the hospital whether they cover the fee and the time. Many ask you to finish it after you start." },
      { do: "Plan the time", how: "The full course takes about a day and a half, with online modules to do first. The verification lasts four years." },
      { do: "Say your plan", how: "If the application asks about TNCC, say you don't have it yet and when you could take it." },
    ],
    say: "I don't have TNCC yet, and I'm ready to finish it within six months of starting.",
    next: "ENA's website lists the courses by date and place.",
  },
  {
    skill: "discharge", title: "Build discharge planning experience",
    why: "It's the heart of case management, one of the ways to use your license away from the bedside.",
    steps: [
      { do: "Join the rounds", how: "Ask to sit in when your unit's case manager goes through the day's discharges." },
      { do: "Own one hard discharge", how: "Follow one patient's plan from start to finish: family, equipment, medicines and follow-up visits." },
      { do: "Talk to a case manager", how: "Ask what their day looks like, what surprised them, and what their employer asked for." },
    ],
    say: "I follow our harder discharges from admission on, and I work closely with our case manager on what the family needs at home.",
    next: "Read three case manager postings near you and note what they all ask for. Employers differ on degrees and certificates.",
  },
  {
    skill: "precept", title: "Start precepting",
    why: "Teaching others is the first thing educator, charge and manager roles look for.",
    steps: [
      { do: "Tell your manager", how: "Say you'd like to precept, and ask what your hospital needs first, such as a short class." },
      { do: "Start small", how: "Offer to take a student for one shift, or to show a new colleague one thing you do well." },
      { do: "Keep count", how: "Write down who you taught, what, and how they did. Numbers make it real on a resume." },
    ],
    say: "I've precepted three new nurses. With the last one, we set one goal for each shift and went over it at the end.",
    next: "Many hospitals run their own preceptor class. Your unit educator will know.",
  },
  {
    skill: "charge", title: "Take your first charge shift",
    why: "It shows you can see the whole unit, not only your own patients.",
    steps: [
      { do: "Ask to be relief charge", how: "Tell your manager you'd like to cover when the regular charge nurse is off." },
      { do: "Shadow the start of a shift", how: "Watch how assignments get made and what the charge nurse asks for in the first hour." },
      { do: "Keep one story", how: "After a hard shift, write down the problem, what you decided and what happened." },
    ],
    say: "I cover charge about twice a month. One night we were short a nurse, and I can tell you how I split the assignment.",
    next: "Your manager is the person to ask. It's rarely posted as a job.",
  },
  {
    skill: "teams", title: "Join a Teams interview without stress",
    why: "Some hospitals interview on Microsoft Teams. It's an easy thing to get stuck on five minutes before you start.",
    steps: [
      { do: "Say yes to the invite", how: "Open the email and accept the invite, so the recruiter knows you're coming. If you can't accept, reply \"I'll be there.\"" },
      { do: "Test it the day before", how: "Open the link on the phone or computer you'll use. On a computer you can choose \"Continue on this browser\" and join without an account." },
      { do: "Join five minutes early", how: "Allow the camera and microphone when it asks. You may wait in a lobby until someone lets you in. That's normal." },
    ],
    say: "I'm on Teams and can hear you fine. If we get cut off, my number is on my application.",
    next: "Ask a friend to call you on Teams once. Two minutes is enough to know it works.",
  },
  {
    skill: "sheets", title: "Learn enough spreadsheets for a lead role",
    why: "Schedules, budgets and quality numbers often live in Excel or Google Sheets.",
    steps: [
      { do: "Open a free one", how: "Google Sheets is free with a Google account. Type in your own shifts for the month." },
      { do: "Learn three things", how: "Add up a column, sort a list, and filter it to one unit or one week." },
      { do: "Use it once at work", how: "Offer to keep a small list for your unit, such as equipment checks. Leave out patient details." },
    ],
    say: "I use spreadsheets for basic lists and totals. I kept our unit's equipment log in one.",
    next: "Search for \"spreadsheet basics\" in your hospital's learning site or public library.",
  },
  {
    skill: "ai", title: "Try an AI assistant, the safe way",
    why: "Some lead roles now mention tools like ChatGPT or Gemini. You can learn the basics in one sitting.",
    steps: [
      { do: "Check your hospital's rule", how: "Ask which tool is allowed at work. Hospitals choose different ones, and some allow none." },
      { do: "Try it on something ordinary", how: "Ask it to turn your notes into a staff meeting agenda. Then ask it to make the agenda shorter." },
      { do: "Keep patients out, and check its work", how: "Never type in anything about a patient. Read every answer before you use it, because it can be wrong and the judgment stays yours." },
    ],
    say: "I've used an AI assistant for agendas and first drafts. I never put in patient information, and I check what it writes.",
    next: "The American Nurses Association has a position statement on using AI ethically in nursing.",
  },
];
export const guideFor = (s: string) => GUIDES.find((g) => g.skill === s);

// ---- interview prep ------------------------------------------------------------
export type Question = { q: string; listen: string; build: string; sample: string };
const SHARED: Question[] = [
  {
    q: "Tell us about a patient whose condition changed quickly on your shift. What did you notice first, and what did you do?",
    listen: "That you notice early, act, and call for help at the right time.",
    build: "Say what looked different, who you called and when, and how it ended.",
    sample: "A patient who had been chatting went quiet and was breathing faster. I stayed in the room, called the charge nurse, and gave the doctor a short summary. We moved them to a higher level of care that hour. Now I say it out loud as soon as something feels off.",
  },
  {
    q: "Two patients need you at the same moment. How do you decide?",
    listen: "A clear reason for who comes first, and that you ask for help.",
    build: "Pick a real shift. Say what each patient needed, what you did first and what you handed to someone else.",
    sample: "One patient was dizzy and trying to get up, and another was due for pain medicine. I went to the first one, because a fall couldn't wait. I asked a colleague to tell the second I'd be ten minutes, and I was.",
  },
  {
    q: "Tell us about a time you disagreed with a colleague about a patient's care.",
    listen: "That you speak up, stay respectful and keep the patient first.",
    build: "Say what worried you, the words you used, and what you both decided.",
    sample: "I thought a patient wasn't ready to go home. I told the doctor what I'd seen that morning and asked if we could check once more. We kept them one more night. We both felt fine about how we talked it through.",
  },
];
export type Prep = { tips: string[]; questions: Question[]; ask: string[] };
export const PREP: Record<string, Prep> = {
  "icu-night-rn": {
    tips: [
      "Have your license number and your schedule limits in front of you. Say early if some weekends won't work.",
      "You'll get two patient scenarios. Think out loud: what you'd check, who you'd call, and what you'd watch next.",
      "Say yes if you can. Watch how the team talks to each other at a busy moment.",
      "If you haven't heard after 5 business days, it's fine to call and ask.",
    ],
    questions: [
      {
        q: "It's 3 AM and a patient on a ventilator starts to get worse. Walk us through your first few minutes.",
        listen: "A calm order: you look at the patient, call the right people and keep the family informed.",
        build: "Say what you'd look at first, when you'd call the respiratory therapist and the intensivist, and what you'd tell the family.",
        sample: "I'd go to the bedside and look at the patient before the screens, and call for help right away. I'd ask the respiratory therapist to come, tell the intensivist what changed and when, and follow the unit's protocol. Once things were steady, I'd call the family.",
      },
      ...SHARED,
      {
        q: "What do you need from a charge nurse on a hard night?",
        listen: "That you know your limits and ask before it's too late.",
        build: "Name one or two things, such as a second pair of hands or a break, and a night when it helped.",
        sample: "A second pair of hands early on. One night I had two sick patients, and my charge nurse took an admission so I could stay with them. I try to ask before I'm behind.",
      },
    ],
    ask: [
      "How often does a nurse here take three patients?",
      "Which weekends would I work first?",
      "Who decides when I'm ready to be on my own?",
      "When nurses float to step-down, how are they shown the unit?",
    ],
  },
  "ed-rn": {
    tips: [
      "Have your license number ready, and know which rotating shifts you can work.",
      "Bring two short stories: one busy shift, and one patient or family who was hard to calm.",
      "If you haven't heard after 5 business days, it's fine to call and ask.",
    ],
    questions: [
      {
        q: "Your four rooms are full and a trauma patient is five minutes away. What do you do?",
        listen: "That you look over your patients, hand off clearly and tell the charge nurse what you need.",
        build: "Say who you'd check first, what you'd hand to the tech or another nurse, and what you'd say to the charge nurse.",
        sample: "I'd look in on my four rooms and tell the charge nurse who worries me most. I'd ask a colleague to watch that room and the tech to repeat vital signs on the others. Then I'd go to the trauma bay knowing they're covered.",
      },
      ...SHARED,
      {
        q: "How do you calm someone who's angry about waiting?",
        listen: "Patience, honest answers and knowing when to get help.",
        build: "Use a real moment. Say what you heard, what you told them, and what changed.",
        sample: "A father had waited three hours with his son. I sat down, said the wait was long, and told him what we were waiting for and when I'd be back. I came back when I said I would, and he thanked me.",
      },
    ],
    ask: [
      "How often do shifts change between days and evenings?",
      "When do new nurses start triage and trauma bays?",
      "Who pays for TNCC, and is the time paid?",
      "What happens when patients wait for a bed upstairs?",
    ],
  },
  "med-surg-night-rn": {
    tips: [
      "Have your license number ready, and be sure three nights a week works for you.",
      "Be ready to talk through how you'd plan a night with five patients.",
      "If you haven't heard after 5 business days, it's fine to call and ask.",
    ],
    questions: [
      {
        q: "You've just taken report on five patients. How do you plan your night?",
        listen: "A plan you can change: who you see first and why, and what can wait.",
        build: "Walk through your first two hours, then say what you'd do if an admission came in.",
        sample: "I'd see the patient I'm most worried about first, then everyone else before the 10 PM meds. I'd group my tasks by room. If an admission came, I'd ask the tech to start the basics and tell the charge nurse what I'm moving to later.",
      },
      ...SHARED,
      {
        q: "A patient's pain isn't better after what you've given. What next?",
        listen: "That you go back and check, believe the patient, and call the provider.",
        build: "Say how you'd check on the patient again, what you'd tell the provider, and how you'd explain it to the patient.",
        sample: "I'd go back and ask where it hurts now and whether it feels different. I'd call the provider with what I gave, when, and what changed. Then I'd tell the patient what we're doing and when I'll be back.",
      },
    ],
    ask: [
      "How often do nurses take a sixth patient?",
      "How many techs are on at night, and what happens when one calls out?",
      "Which weekends would I work first?",
      "Where have nurses from this unit moved on to?",
    ],
  },
};
export const CHECKLIST: { id: string; text: string }[] = [
  { id: "invite", text: "Accept the calendar invite, or reply that you'll be there." },
  { id: "tech", text: "If it's on video, open the link and test your camera and sound the day before." },
  { id: "reread", text: "Read the role page again, above all the shift, the weekends and the ratio." },
  { id: "stories", text: "Have two or three stories ready, with nothing that could identify a patient." },
  { id: "papers", text: "Gather your license number, BLS and any other cards, and two references with phone numbers." },
  { id: "ask", text: "Pick two questions to ask them." },
];

// Short guides a recruiter can send one applicant before an interview. Strong candidates may get none.
export type SentPage = { id: string; title: string; lead: string; parts: { title: string; items: string[] }[] };
export const SENT_PAGES: SentPage[] = [
  {
    id: "new-grad", title: "Your first nursing interview",
    lead: "You don't need years of stories. They know you're new, and they want to see how you learn and when you ask for help.",
    parts: [
      { title: "What they'd like to hear", items: ["Why this unit, in one or two sentences.", "A clinical rotation that taught you something, and what you'd do differently now.", "How you ask for help when you're unsure."] },
      { title: "What to ask", items: ["How long is orientation, and who decides when I'm ready to be on my own?", "Will I have the same preceptor?", "How many new graduates started last year, and how are they doing?"] },
      { title: "On the day", items: ["Join or arrive ten minutes early.", "It's fine to pause and think before you answer.", "If you can't make it, call. They can often find another time."] },
    ],
  },
  {
    id: "end-of-life", title: "Caring for people at the end of life",
    lead: "Some patients won't get better, in the ICU as well as in hospice. The goal is then comfort and quality of life, not a cure. Hospice is usually for people a doctor expects to live six months or less.",
    parts: [
      { title: "What the work is like", items: ["You care for the family as well as the patient.", "You work with doctors, social workers, spiritual advisors and volunteers.", "Hospice care can be at home, in a nursing home, in a hospital or in a hospice center.", "Patients you know well will die. Ask how the team looks after each other."] },
      { title: "Before the interview", items: ["Think of a time you comforted someone when nothing could be fixed.", "Be honest about how you feel about death. They'd rather hear it now.", "Leave out names and details that could identify a patient."] },
      { title: "What to ask", items: ["How many patients would I have, and how often would I see each one?", "Who do I call at night when a family needs help?", "What support is there after a hard week?"] },
    ],
  },
];
export type Sendable = { id: string; label: string; href: (slug: string) => string; why: string };
export const SENDABLE: Sendable[] = [
  { id: "role", label: "How we interview for this role", href: (slug) => `/nurse/${slug}/prep`, why: "The steps, practice questions and a checklist." },
  { id: "new-grad", label: "Your first nursing interview", href: () => "/nurse/guides/new-grad", why: "For nurses who are just starting." },
  { id: "end-of-life", label: "Caring for people at the end of life", href: () => "/nurse/guides/end-of-life", why: "What the work is like, and what to think about first." },
  { id: "teams", label: "Joining an interview on Teams", href: () => "/nurse/toolkit/teams", why: "How to accept the invite and test your sound." },
];
export const sendable = (id: string) => SENDABLE.find((g) => g.id === id);
export const SAMPLE_GUIDE: Record<string, string> = { "icu-night-rn": "end-of-life", "ed-rn": "teams", "med-surg-night-rn": "new-grad" }; // what each new application starts with, marked as a sample

// ---- the commitment form ----------------------------------------------------------
// Both sides say yes to the basics before the nurse fills anything in. It isn't a contract.
export const HOSPITAL_PROMISES = [
  "An answer within 24 hours of your application, and within 5 business days of your last interview.",
  "An offer inside the pay range above.",
  "No change to the shift or weekends without asking you first.",
];
export function jobTerms(r: Role): { id: string; label: string; text: string }[] {
  return [
    { id: "pay", label: "Pay", text: `$${r.payMin} to $${r.payMax} an hour, based on your years of experience.` },
    { id: "location", label: "Location", text: `${HOSPITAL.name}, ${HOSPITAL.city}, ${HOSPITAL.state}. All shifts are on site.` },
    { id: "schedule", label: "Schedule", text: r.shift },
    ...r.time.filter((t) => t.id === "oncall").map((t) => ({ id: "on call", label: t.label, text: t.text })),
  ];
}

// ---- day-in-the-life video ----------------------------------------------------------
// There's no footage: each video is a sample storyboard, which is also the list of what to film.
export type Scene = { time: string; title: string; text: string; icon: "talk" | "walk" | "care" | "bed" | "break" | "sun" };
export const VIDEOS: Record<string, Scene[]> = {
  "icu-night-rn": [
    { time: "7 PM", title: "Handoff", text: "The day nurse walks you through your two patients at the bedside.", icon: "talk" },
    { time: "9 PM", title: "Rounds", text: "You go over the night's plan with the intensivist.", icon: "walk" },
    { time: "11 PM", title: "Meds and checks", text: "You give meds, adjust drips and check on both rooms.", icon: "care" },
    { time: "2 AM", title: "A new patient", text: "Someone comes up from the emergency department. The team helps you settle them in.", icon: "bed" },
    { time: "3:30 AM", title: "Your break", text: "The charge nurse covers your patients while you eat.", icon: "break" },
    { time: "7 AM", title: "Going home", text: "You hand off to the day nurse and leave.", icon: "sun" },
  ],
  "ed-rn": [
    { time: "Start", title: "Huddle", text: "The team meets at the charge desk, and you get four rooms.", icon: "talk" },
    { time: "Hour 1", title: "Your rooms", text: "You see each patient and sort out who can't wait.", icon: "walk" },
    { time: "Hour 4", title: "Trauma bay", text: "A trauma comes in. Everyone has a job, and a colleague watches your rooms.", icon: "bed" },
    { time: "Hour 6", title: "Your break", text: "The float nurse covers you.", icon: "break" },
    { time: "Hour 8", title: "Families", text: "You explain the wait, the tests and what comes next.", icon: "care" },
    { time: "Hour 12", title: "Going home", text: "You hand off at the bedside and leave.", icon: "sun" },
  ],
  "med-surg-night-rn": [
    { time: "7 PM", title: "Report", text: "You take report on five patients.", icon: "talk" },
    { time: "8 PM", title: "First round", text: "You see everyone before the 10 PM meds.", icon: "walk" },
    { time: "11 PM", title: "Post-op checks", text: "Pain control, dressings and getting patients moving safely.", icon: "care" },
    { time: "1 AM", title: "An admission", text: "One new patient arrives. A tech helps you settle them in.", icon: "bed" },
    { time: "3 AM", title: "Your break", text: "The charge nurse has no patients of their own, so they can cover you.", icon: "break" },
    { time: "7 AM", title: "Going home", text: "Morning labs are done, and you hand off.", icon: "sun" },
  ],
};

// ---- samples, so every screen can be seen filled in ------------------------------------
export const SAMPLE_PROFILE: Profile = { unit: "medsurg", years: "3to5", skills: ["postop", "pain", "wound", "prioritize", "handoff", "discharge", "family", "ehr", "precept"], goal: "off", wants: ["days", "weekends"] };
export const SAMPLE_RESUME = "Hi, I'm Jamie, and I'm licensed in Indiana. I've worked nights on a 30-bed med-surg unit for four years, mostly with patients after surgery. I'm good at keeping five patients on track and at explaining things to families. Last winter I trained two new nurses. I'm looking for an ICU that will teach me, with every third weekend at most.";

// ---- voice and video resume -----------------------------------------------------
export const RESUME_SECONDS = 180;
export const PRACTICE_SECONDS = 120;
export const RESUME_PROMPTS = [
  "Say your name, and the state your license is from. Leave out the license number.",
  "Where do you work now? Tell us the unit, the kind of patients, and how long you've been there.",
  "What are you good at? Pick two or three skills, and one example. Leave out anything that could identify a patient.",
  "What are you looking for next: the shift, the unit, or something new to learn?",
];
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// ---- what this browser remembers -------------------------------------------------
const KEY = "ct-nurse-v1";
type Saved = { profile: Profile | null; ticked: string[] };
const NONE: Saved = { profile: null, ticked: [] };

function isProfile(p: unknown): p is Profile {
  const x = p as Profile | null;
  return !!x && x.unit in UNITS && x.years in YEARS && x.goal in GOALS && Array.isArray(x.skills) && x.skills.every((s) => s in SKILLS) && Array.isArray(x.wants) && x.wants.every((w) => w in WANTS);
}
export function loadNurse(): Saved {
  if (typeof window === "undefined") return NONE;
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || "{}");
    return { profile: isProfile(v.profile) ? v.profile : null, ticked: Array.isArray(v.ticked) ? v.ticked.filter((t: unknown) => typeof t === "string") : [] };
  } catch {
    return NONE;
  }
}
export function saveNurse(patch: Partial<Saved>) {
  // private windows can refuse storage; the page still works, it just won't remember
  try { window.localStorage.setItem(KEY, JSON.stringify({ ...loadNurse(), ...patch })); } catch { /* not saved */ }
}
