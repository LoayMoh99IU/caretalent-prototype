// Sample data for the clickable prototype used on the customer calls.
// Everything here is invented: the hospital, the roles, the pay and every number.
// Nothing is sent to a server; the prototype keeps the visitor's own actions in
// this browser's localStorage so the nurse and recruiter views can talk to each other.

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
};

export const APPLICANTS: Applicant[] = [
  { id: "a1", name: "Jordan Ellis", role: "icu-night-rn", source: "PracticeLink", fit: "passed", flags: [], status: "received", days: 1 },
  { id: "a2", name: "Priya Raman", role: "icu-night-rn", source: "Indeed", fit: "flagged", flags: ["No ACLS yet"], status: "received", days: 2 },
  { id: "a3", name: "Marcus Webb", role: "icu-night-rn", source: "Careers site", fit: "passed", flags: [], status: "qualified", days: 0 },
  { id: "a4", name: "Ana Torres", role: "ed-rn", source: "Indeed", fit: "passed", flags: [], status: "interview", days: 3 },
  { id: "a5", name: "Sam Okafor", role: "med-surg-night-rn", source: "Indeed", fit: "flagged", flags: ["Days only"], status: "received", days: 6 },
];

export const roleBySlug = (slug: string) => ROLES.find((r) => r.slug === slug) ?? ROLES[0];
export const pay = (r: Role) => `$${r.payMin} to $${r.payMax} an hour`;

// ---- this browser's prototype state -------------------------------------

const KEY = "ct-proto-v2";
export type Store = {
  approved: boolean; // the ICU draft was approved by the recruiter
  mine: Applicant | null; // the application the visitor made on the nurse side
  statuses: Record<string, Status>;
};
const EMPTY: Store = { approved: false, mine: null, statuses: {} };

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
