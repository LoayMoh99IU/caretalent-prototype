// Sample data for the clickable prototype used on the customer calls.
// Everything here is invented: the hospital, the roles, the pay and every number.
// Applications, status changes and page approvals are saved in Supabase
// (lib/protoDb.ts), so the nurse and recruiter views work across devices.

export const HOSPITAL = {
  name: "Maple Ridge Medical Center",
  city: "Riverbend",
  state: "IN",
};

export type Fit = { id: string; text: string; kind: "license" | "soft" };

export type Role = {
  slug: string;
  title: string;
  unit: string;
  shift: string;
  payMin: number;
  payMax: number;
  ratio: string;
  team: string;
  night: string[];
  time: { id: string; label: string; text: string }[]; // what the job asks of your time, beyond the shift
  lead: { boss: string; team: string }; // who you'd report to and how the team works: a role and a background, never a name
  interview: string[];
  fit: Fit[];
  baseline: number; // qualified applicants a month before CareTalent, from the hospital's own numbers
};

export const ROLES: Role[] = [
  {
    slug: "icu-night-rn",
    title: "ICU Night RN",
    unit: "24-bed Medical ICU. Mostly sepsis, respiratory failure and post-procedure patients.",
    shift: "Nights, 7 PM to 7 AM. Three 12-hour shifts a week, every third weekend.",
    payMin: 48,
    payMax: 62,
    ratio: "1 nurse to 2 patients, and 1 to 1 for unstable patients.",
    team: "Charge nurse, respiratory therapist and an intensivist on site all night.",
    night: [
      "You start at 7 PM with a bedside handoff from the day nurse. Most nights you care for two patients on ventilators or drips.",
      "You round with the intensivist around 9 PM, give meds and do assessments through the night, and help admit patients from the emergency department.",
      "You hand off at 7 AM. The charge nurse covers your break.",
    ],
    time: [
      { id: "start", label: "Start time", text: "7 PM. You can arrange a 7:30 PM start with the manager, and the charge nurse takes your handoff." },
      { id: "off", label: "Time off", text: "24 paid days in your first year. The schedule is posted 6 weeks ahead, and you can swap shifts." },
      { id: "holiday", label: "Holidays", text: "You work every other major holiday." },
      { id: "float", label: "Floating", text: "To step-down only, about once a month." },
      { id: "oncall", label: "On call and travel", text: "None. When your shift ends, you're off." },
    ],
    lead: {
      boss: "The ICU nurse manager, who has led this unit for five years and worked nights here before that. You'd meet in the interview. On your shift, you'd go to the charge nurse first.",
      team: "Quiet and close. Half the nurses have been here more than three years, and the charge nurse checks in with everyone around 2 AM. New nurses keep one preceptor for their first 10 weeks.",
    },
    interview: [
      "A 20-minute phone call with the recruiter about your experience and schedule.",
      "A 45-minute meeting with the ICU nurse manager and a charge nurse, including two patient scenarios.",
      "A unit tour and shadowing for one hour, if you'd like.",
      "An answer within 5 business days of the last step.",
    ],
    fit: [
      { id: "license", text: "Do you have an active RN license in Indiana or a compact state?", kind: "license" },
      { id: "icu", text: "Do you have at least 1 year of ICU experience?", kind: "soft" },
      { id: "acls", text: "Do you have current BLS and ACLS?", kind: "soft" },
    ],
    baseline: 3,
  },
  {
    slug: "ed-rn",
    title: "Emergency Department RN",
    unit: "32-bed Level II trauma emergency department, about 140 visits a day.",
    shift: "Rotating days and evenings, 12-hour shifts, every other weekend.",
    payMin: 45,
    payMax: 59,
    ratio: "1 nurse to 4 patients, 1 to 2 in trauma bays.",
    team: "Charge nurse, two ED physicians, a tech per pod and a social worker until midnight.",
    night: [
      "You start with a huddle at the charge desk and take a pod of four rooms.",
      "Most shifts mix chest pain, falls and abdominal pain, with one or two trauma activations.",
      "You hand off at the bedside, and a float nurse covers breaks.",
    ],
    time: [
      { id: "start", label: "Start time", text: "7 AM or 11 AM. You find out which one with your schedule, not the day before." },
      { id: "off", label: "Time off", text: "22 paid days in your first year. The schedule is posted 4 weeks ahead. Time off in July and December goes by turns." },
      { id: "holiday", label: "Holidays", text: "You work three of the six major holidays." },
      { id: "float", label: "Floating", text: "None. You stay in the emergency department." },
      { id: "oncall", label: "On call and travel", text: "On call from home about once a month, for 12 hours. You'd need to be in within 45 minutes. No travel." },
    ],
    lead: {
      boss: "The emergency department nurse manager, two years in the job after 11 years as an ED nurse. You'd meet in the interview, and they're on the floor most afternoons.",
      team: "Fast and loud, and people step in without being asked. After a hard case, the team takes five minutes to talk it through.",
    },
    interview: [
      "A 20-minute call with the recruiter.",
      "A 45-minute meeting with the ED manager and a charge nurse.",
      "An answer within 5 business days.",
    ],
    fit: [
      { id: "license", text: "Do you have an active RN license in Indiana or a compact state?", kind: "license" },
      { id: "ed", text: "Do you have at least 1 year of emergency or acute care experience?", kind: "soft" },
      { id: "tncc", text: "Do you have TNCC or are you willing to get it within 6 months?", kind: "soft" },
    ],
    baseline: 4,
  },
  {
    slug: "med-surg-night-rn",
    title: "Med-Surg Night RN",
    unit: "36-bed medical-surgical unit, mostly post-op orthopedic and general surgery.",
    shift: "Nights, 7 PM to 7 AM, three shifts a week, every third weekend.",
    payMin: 40,
    payMax: 52,
    ratio: "1 nurse to 5 patients.",
    team: "Charge nurse without a patient load, two techs and a rapid response nurse on call.",
    night: [
      "You take report on five patients and do assessments before 10 PM meds.",
      "Nights are steady: pain control, early mobility and post-op checks, with an admission or two.",
      "You hand off at 7 AM after morning labs.",
    ],
    time: [
      { id: "start", label: "Start time", text: "7 PM. Later starts aren't possible on this unit." },
      { id: "off", label: "Time off", text: "24 paid days in your first year. You pick your own shifts first, 6 weeks ahead, and the manager fills the gaps." },
      { id: "holiday", label: "Holidays", text: "You work every other major holiday." },
      { id: "float", label: "Floating", text: "To other medical units, about twice a month." },
      { id: "oncall", label: "On call and travel", text: "None. When your shift ends, you're off." },
    ],
    lead: {
      boss: "The med-surg nurse manager, new in the job since September. You'd meet in the interview. They work days, so the night charge nurse is the person you'd see most.",
      team: "A mix of new graduates and nurses with 20 years here. Nights are calmer than days, so people have time to teach.",
    },
    interview: [
      "A 20-minute call with the recruiter.",
      "A 30-minute meeting with the unit manager.",
      "An answer within 5 business days.",
    ],
    fit: [
      { id: "license", text: "Do you have an active RN license in Indiana or a compact state?", kind: "license" },
      { id: "nights", text: "Can you work three night shifts a week?", kind: "soft" },
    ],
    baseline: 5,
  },
];

export const BOARDS = ["Indeed", "LinkedIn", "PracticeLink", "Careers site"] as const;
export type Board = (typeof BOARDS)[number] | "Unknown source";
// The ?src= code each job board's tracked link carries, so an application is credited to it.
export const BOARD_CODE: Record<(typeof BOARDS)[number], string> = { Indeed: "indeed", LinkedIn: "linkedin", PracticeLink: "practicelink", "Careers site": "careers" };
export const boardFromCode = (code: string | null): Board | null =>
  (Object.entries(BOARD_CODE).find(([, c]) => c === code)?.[0] as Board | undefined) ?? null;

// Sample month on CareTalent pages: visits, applicants and qualified applicants by source.
export const MONTH: Record<string, Record<Board, [number, number, number]>> = {
  "icu-night-rn": {
    Indeed: [410, 22, 3],
    LinkedIn: [160, 6, 1],
    PracticeLink: [90, 7, 3],
    "Careers site": [120, 6, 2],
    "Unknown source": [40, 2, 0],
  },
  "ed-rn": {
    Indeed: [520, 31, 4],
    LinkedIn: [140, 5, 1],
    PracticeLink: [70, 4, 2],
    "Careers site": [150, 8, 2],
    "Unknown source": [30, 1, 0],
  },
  "med-surg-night-rn": {
    Indeed: [380, 26, 4],
    LinkedIn: [60, 2, 0],
    PracticeLink: [40, 3, 1],
    "Careers site": [110, 7, 2],
    "Unknown source": [0, 0, 0],
  },
};

export type Status = "received" | "qualified" | "interview" | "rejected" | "hired";
export const STATUS_LABEL: Record<Status, string> = {
  received: "Received",
  qualified: "Qualified",
  interview: "Interview",
  rejected: "Not moving forward",
  hired: "Hired",
};
export const NEXT: Record<Status, Status[]> = {
  received: ["qualified", "interview", "rejected"],
  qualified: ["interview", "rejected", "hired"],
  interview: ["hired", "rejected"],
  rejected: [],
  hired: [],
};

export type Applicant = {
  id: string;
  name: string;
  role: string; // slug
  source: Board;
  fit: "passed" | "flagged";
  flags: string[];
  status: Status;
  days: number; // days since last update
  mine?: boolean; // submitted by the visitor on this device
  sample?: boolean; // one of the invented applicants
};

// The invented applicants are seeded in Supabase (0006_role_pages_prototype.sql).

export const roleBySlug = (slug: string) => ROLES.find((r) => r.slug === slug) ?? ROLES[0];
export const pay = (r: Role) => `$${r.payMin} to $${r.payMax} an hour`;

// ---- what this browser remembers ------------------------------------------
// The applications themselves are saved in Supabase (lib/protoDb.ts). This browser
// only remembers which application is yours and whether you approved the ICU draft.

const KEY = "ct-proto-v3";
export type Store = {
  approved: boolean; // the ICU draft was approved by the recruiter in this browser
  mineId: string | null; // id of the application the visitor sent from the nurse side
  mineSource: Board | null;
  arrivedFrom: Board | null; // job board whose tracked link brought the visitor here
  videos: string[]; // roles whose page shows the day-in-the-life video
  guides: Record<string, SentGuide>; // short guides sent before an interview, by application id
  facts: Record<string, string>; // what the recruiter confirmed on the ICU draft, by item id
};
// These three are kept in this browser only: they show up on the nurse side of the same browser, not on another device.
export type SentGuide = { guide: string; read: boolean; sample?: boolean }; // sample: filled in by the prototype, not picked by a recruiter

const EMPTY: Store = { approved: false, mineId: null, mineSource: null, arrivedFrom: null, videos: ["icu-night-rn", "ed-rn"], guides: {}, facts: {} };

export function load(): Store {
  if (typeof window === "undefined") return EMPTY;
  try {
    return { ...EMPTY, ...JSON.parse(window.localStorage.getItem(KEY) || "{}") };
  } catch {
    return EMPTY;
  }
}
export function save(patch: Partial<Store>) {
  const next = { ...load(), ...patch };
  window.localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}
export function sendGuide(id: string, guide: SentGuide | null) {
  const { [id]: _old, ...rest } = load().guides;
  return save({ guides: guide ? { ...rest, [id]: guide } : rest });
}
export function reset() {
  window.localStorage.removeItem(KEY);
}

// "Your time" for a role page. Once a recruiter has approved the ICU draft in this browser, their answers replace the sample ones.
export const REVIEWED = "icu-night-rn";
const NOT_OFFERED: Record<string, string> = { holiday: "No holiday rotation.", float: "None. You stay on this unit.", diff: "No night differential.", bonus: "No sign-on bonus." };
const notOffered = (said: string) => /^(not offered|none|no|n\/a)\.?$/i.test(said);
export function roleTime(r: Role, store: Store) {
  if (r.slug !== REVIEWED || !store.approved) return r.time;
  return r.time.map((t) => {
    const said = store.facts[t.id];
    return said ? { ...t, text: notOffered(said) ? NOT_OFFERED[t.id] ?? said : said } : t;
  });
}
export const PAY_NOTE = "Night and weekend differentials are confirmed at offer.";
export function rolePayNote(r: Role, store: Store) {
  const { diff, bonus } = store.facts;
  if (r.slug !== REVIEWED || !store.approved || !diff || !bonus) return PAY_NOTE;
  const end = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);
  return [notOffered(diff) ? NOT_OFFERED.diff : end(`Night differential: ${diff}`), notOffered(bonus) ? NOT_OFFERED.bonus : end(`Sign-on bonus: ${bonus}`)].join(" ");
}

// schema.org JobPosting for the public role page (findability, Q27)
export function jobPosting(r: Role) {
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: r.title,
    description: [r.unit, r.shift, r.ratio, ...r.night].join(" "),
    datePosted: "2026-12-15",
    validThrough: "2027-02-28",
    employmentType: "FULL_TIME",
    directApply: true,
    hiringOrganization: { "@type": "Organization", name: HOSPITAL.name },
    jobLocation: {
      "@type": "Place",
      address: { "@type": "PostalAddress", addressLocality: HOSPITAL.city, addressRegion: HOSPITAL.state, addressCountry: "US" },
    },
    baseSalary: {
      "@type": "MonetaryAmount",
      currency: "USD",
      value: { "@type": "QuantitativeValue", minValue: r.payMin, maxValue: r.payMax, unitText: "HOUR" },
    },
  };
}
