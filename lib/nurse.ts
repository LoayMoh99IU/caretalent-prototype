// Content and rules for the nurse features asked for on Dec 30, 2026: roles from your skills,
// the career toolkit and interview prep. See docs/nurse-features.md.
//
// The rules are plain counting, with no AI: a role lists the skills its unit uses, and the page says how
// many of them the nurse ticked. A nurse's answers stay in this browser and never reach the hospital.
// The hospital, roles and tips are sample content. Course facts were checked on Dec 30, 2026 (see the doc).
import { Role } from "./demo";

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
// The database takes applications for the three open roles only, so nobody can apply to these here.
export type Path = { id: string; title: string; what: string; schedule: string; skills: SkillId[]; bedside: boolean; stepUp: boolean };
export const PATHS: Path[] = [
  { id: "charge", title: "Charge nurse", what: "Runs the shift: assignments, admissions and backup for the team.", schedule: "Same shifts as the unit, every third weekend.", skills: ["prioritize", "handoff", "rapid", "precept", "charge"], bedside: true, stepUp: true },
  { id: "manager", title: "Nurse manager", what: "Leads a unit: hiring, schedules, budget and quality.", schedule: "Weekdays, and on call by phone one week in four.", skills: ["charge", "precept", "family", "sheets", "teams", "ai"], bedside: false, stepUp: true },
  { id: "case", title: "Case manager", what: "Plans safe discharges and lines up the care that comes after.", schedule: "Weekdays, and one weekend in eight.", skills: ["discharge", "family", "older", "ehr", "teams"], bedside: false, stepUp: false },
  { id: "educator", title: "Nurse educator", what: "Trains new nurses and keeps the team's skills current.", schedule: "Weekdays, with some evenings for night staff.", skills: ["precept", "handoff", "rapid", "teams", "ehr"], bedside: false, stepUp: true },
  { id: "informatics", title: "Informatics nurse", what: "Makes charting and other systems work for the people who use them.", schedule: "Weekdays.", skills: ["ehr", "precept", "sheets", "teams", "ai"], bedside: false, stepUp: false },
];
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
export type Question = { q: string; listen: string; build: string };
const SHARED: Question[] = [
  {
    q: "Tell us about a patient whose condition changed quickly on your shift. What did you notice first, and what did you do?",
    listen: "That you notice early, act, and call for help at the right time.",
    build: "Say what looked different, who you called and when, and how it ended.",
  },
  {
    q: "Two patients need you at the same moment. How do you decide?",
    listen: "A clear reason for who comes first, and that you ask for help.",
    build: "Pick a real shift. Say what each patient needed, what you did first and what you handed to someone else.",
  },
  {
    q: "Tell us about a time you disagreed with a colleague about a patient's care.",
    listen: "That you speak up, stay respectful and keep the patient first.",
    build: "Say what worried you, the words you used, and what you both decided.",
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
      },
      ...SHARED,
      {
        q: "What do you need from a charge nurse on a hard night?",
        listen: "That you know your limits and ask before it's too late.",
        build: "Name one or two things, such as a second pair of hands or a break, and a night when it helped.",
      },
    ],
    ask: [
      "How often does a nurse here take three patients?",
      "Which weekends would I work, and how far ahead is the schedule posted?",
      "How long is orientation, and will I have one preceptor?",
      "How often do nurses float to other units?",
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
      },
      ...SHARED,
      {
        q: "How do you calm someone who's angry about waiting?",
        listen: "Patience, honest answers and knowing when to get help.",
        build: "Use a real moment. Say what you heard, what you told them, and what changed.",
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
      },
      ...SHARED,
      {
        q: "A patient's pain isn't better after what you've given. What next?",
        listen: "That you go back and check, believe the patient, and call the provider.",
        build: "Say how you'd check on the patient again, what you'd tell the provider, and how you'd explain it to the patient.",
      },
    ],
    ask: [
      "How often do nurses take a sixth patient?",
      "How many techs are on at night, and what happens when one calls out?",
      "Which weekends would I work, and how far ahead is the schedule posted?",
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
