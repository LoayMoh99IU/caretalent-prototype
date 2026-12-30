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
};
// These two are kept in this browser only: they show up on the nurse side of the same browser, not on another device.
export type SentGuide = { guide: string; read: boolean; sample?: boolean }; // sample: filled in by the prototype, not picked by a recruiter

const EMPTY: Store = { approved: false, mineId: null, mineSource: null, arrivedFrom: null, videos: ["icu-night-rn", "ed-rn"], guides: {} };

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
