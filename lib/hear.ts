// Turns what a nurse says (or types) into the answers of the skills steps: plain word matching, no AI.
// It's a first guess. The nurse sees every tick and can change it before any role is shown.
import type { GoalId, Profile, SkillId, UnitId, WantId, YearsId } from "./nurse";

export const TALK_QUESTIONS = [
  { id: "work", ask: "Where do you work now, and how long have you been a nurse?", example: "I've worked in the ICU for five years." },
  { id: "good", ask: "What kind of patients do you care for, and what are you good at?", example: "Older patients mostly. I'm good with ventilators and talking with families." },
  { id: "goal", ask: "What would you like to do next?", example: "I'd like to leave the bedside, or maybe lead a team." },
  { id: "when", ask: "What schedule works for you?", example: "Days, and fewer weekends." },
] as const;

const UNIT: [UnitId, RegExp][] = [
  ["stepdown", /step[- ]?down|telemetry|\btele\b|progressive care|\bpcu\b/],
  // speech-to-text often hears "ICU" as "I see you"
  ["icu", /\bi\.?c\.?u\b|\bi see you\b|intensive care|critical care/],
  ["ed", /emergency|\be\.?r\b|\be\.?d\b(?! nurse educator)/],
  ["medsurg", /med(ical)?[- ]?(and )?surg/],
  ["longterm", /hospice|long[- ]?term|nursing home|skilled nursing|assisted living/],
  ["clinic", /clinic\b|outpatient|doctor'?s office|primary care/],
  ["other", /new grad|just (graduated|starting|started)|student|\bschool\b|labor and delivery|pediatric|operating room|psych/],
];
const SKILL: [SkillId, RegExp][] = [
  ["vent", /ventilat|\bvents?\b/],
  ["drips", /\bdrips?\b|titrat|infusion/],
  ["rhythm", /rhythm|\be[ck]g|telemetry|heart monitor/],
  ["rapid", /rapid response|gets? worse|deteriorat|\bcodes?\b|emergenc(y|ies) situation/],
  ["triage", /triage/],
  ["trauma", /trauma/],
  ["iv", /\biv'?s?\b|\bi\.v\.|blood draw|phlebotom/],
  ["postop", /post[- ]?op|after surgery|surgical patients/],
  ["pain", /\bpain\b/],
  ["wound", /wound/],
  ["older", /\b(older|elderly|geriatric)\b|\bold(er)? (patients|people|adults|folks)|seniors/],
  ["endoflife", /end[- ]of[- ]life|hospice|palliative|dying/],
  ["prioritize", /prioriti|several patients|many patients|multitask|busy/],
  ["handoff", /hand[- ]?offs?|handover|giving report/],
  ["family", /famil/],
  ["discharge", /discharge/],
  ["precept", /precept|teach|train(ing|ed)? (new|the new|nurses|students|people)|mentor/],
  ["charge", /charge nurse|\bin charge\b|charge shift|lead(ing)? (a|the|my) (shift|team)/],
  ["ehr", /charting|\bepic\b|\bcerner\b|electronic (health|medical) record/],
  ["teams", /\bteams\b|\bzoom\b|video call/],
  ["sheets", /spreadsheet|\bexcel\b|google sheets/],
  ["ai", /chat ?gpt|\bgemini\b|\bclaude\b|\bcopilot\b|\ba\.?i\.? (tool|assistant)/],
];
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, couple: 2, three: 3, few: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30 };

// "not", "don't", "tired of" and the like up to five words before the match mean the nurse doesn't have it.
const NOT = /\b(not|no|never|without|don'?t|doesn'?t|haven'?t|can'?t|isn'?t|aren'?t|nor|except|avoid|hate|(anything|everything) but|(tired|sick|done|enough) (of|with)|tired|rather not)(\s+\S+){0,5}\s*$/;
function says(text: string, re: RegExp) {
  for (const m of text.matchAll(new RegExp(re.source, "g"))) {
    const before = text.slice(0, m.index).split(/[.,;!?]|(?<!anything |everything )\bbut\b/).pop() ?? "";
    if (!NOT.test(before)) return true;
  }
  return false;
}
const clean = (s: string) => ` ${s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ")} `;

function hearYears(t: string): YearsId | null {
  if (/new grad|just (graduated|starting|started)|\bmonths?\b|less than (a|one|1) year|student/.test(t) && !/\d+ years|(two|three|four|five|six|seven|eight|nine|ten) years/.test(t)) return "under1";
  let years = 0;
  t = t.replace(/\S+(?:[- ]\S+)? years? old\b/g, ""); // their age, not their experience
  for (const m of t.matchAll(/(\d+(?:\.\d+)?|[a-z]+)(?:[- ]([a-z]+))?(?: of)?(?: and a half)?\+? years?\b/g)) {
    const tens = WORDS[m[1]], unit = m[2] ? WORDS[m[2]] : undefined;
    const n = Number(m[1]) || (tens && tens >= 20 && unit ? tens + unit : unit ?? tens ?? 0); // "twenty five years", "a couple years", "a few years"
    years = Math.max(years, n);
  }
  if (!years) return /\bdecades?\b/.test(t) ? "6plus" : null;
  return years < 1 ? "under1" : years < 3 ? "1to2" : years < 6 ? "3to5" : "6plus";
}

export type Heard = Partial<Profile> & { skills: SkillId[]; wants: WantId[] };
export function hear(answers: Record<string, string>): Heard {
  const work = clean(answers.work ?? ""), good = clean(answers.good ?? ""), goal = clean(answers.goal ?? ""), when = clean(answers.when ?? "");
  const unit = (UNIT.find(([, re]) => says(work, re)) ?? UNIT.find(([, re]) => says(good, re)))?.[0];
  const goalId: GoalId | undefined =
    /not sure|don'?t know|no idea|unsure/.test(goal) ? "unsure" :
    says(goal, /(leave|leaving|get off|get out of|move off|away from|off|out of)( the| of the)? bedside|desk job|case manage|informatics|educator/) || /no more bedside|(tired of|done with|not at) (the )?bedside/.test(goal) ? "off" :
    /(leave|leaving|off)( the)? bedside/.test(goal) ? "bedside" : // "I don't want to leave the bedside"
    says(goal, /\blead|manager|management|charge|step up|promot|director|supervis/) ? "lead" :
    says(goal, /new (unit|specialty|area)|different (unit|specialty|area)|something new|try|move to|switch|transfer/) ? "specialty" :
    says(goal, /\bstay|bedside|same\b/) ? "bedside" : undefined;
  const wants: WantId[] = [];
  if (says(when, /\bdays?\b(?! off)|daytime|mornings?/)) wants.push("days");
  if (says(when, /\bnights?\b/)) wants.push("nights");
  if (/(no|not|fewer|less|without|off|free)( \S+){0,2} weekends?|weekends? (off|free|with my)/.test(when)) wants.push("weekends");
  return {
    unit, goal: goalId, wants,
    years: hearYears(work) ?? hearYears(good) ?? undefined,
    skills: SKILL.filter(([, re]) => says(work + "." + good, re)).map(([s]) => s),
  };
}
