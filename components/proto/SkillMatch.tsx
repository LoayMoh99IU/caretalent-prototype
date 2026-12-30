"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { HOSPITAL, ROLES, pay } from "@/lib/demo";
import { hear } from "@/lib/hear";
import { GOALS, GoalId, PATHS, Profile, SKILLS, SAMPLE_PROFILE, SKILL_GROUPS, SkillId, UNITS, UnitId, WANTS, WantId, YEARS, YearsId, guideFor, loadNurse, rankRoles, saveNurse, suggestPaths } from "@/lib/nurse";
import Talk from "./Talk";
import { showAlert } from "./showAlert";

const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[];
const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

export function SkillLinks({ skills }: { skills: SkillId[] }) {
  return (
    <ul className="ct-skilllist">
      {skills.map((s) => <li key={s}>{guideFor(s) ? <Link href={`/nurse/toolkit/${s}`}>{SKILLS[s]}</Link> : SKILLS[s]}</li>)}
    </ul>
  );
}

// talk: start with the questions asked out loud (/nurse/talk) instead of the three steps (/nurse/match)
export default function SkillMatch({ talk = false }: { talk?: boolean }) {
  const router = useRouter();
  const [talking, setTalking] = useState(talk);
  const [heard, setHeard] = useState(false);
  const [sample, setSample] = useState(false);
  const [step, setStep] = useState<0 | 1 | 2 | 3 | null>(null); // 3 = results, null = not read from this browser yet
  const [unit, setUnit] = useState<UnitId | null>(null);
  const [years, setYears] = useState<YearsId | null>(null);
  const [skills, setSkills] = useState<SkillId[]>([]);
  const [goal, setGoal] = useState<GoalId | null>(null);
  const [wants, setWants] = useState<WantId[]>([]);
  const [edited, setEdited] = useState(false); // the nurse changed the ticks, so a new unit doesn't overwrite them
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0); // the same error twice still brings the reader back to it
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => { if (error) showAlert(alert.current); }, [error, tries]);

  function fill(p: Profile) { setUnit(p.unit); setYears(p.years); setSkills(p.skills); setGoal(p.goal); setWants(p.wants); setEdited(true); }
  useEffect(() => { const { profile } = loadNurse(); if (profile && !talk) { fill(profile); setStep(3); } else setStep(0); }, [talk]);
  // Moving between steps puts the reader at the new heading.
  useEffect(() => { if (moved.current) { heading.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); } }, [step, talking, sample]);

  function go(to: 0 | 1 | 2 | 3) { moved.current = true; setError(""); setStep(to); }
  function chooseUnit(u: UnitId) { setUnit(u); if (!edited) setSkills([...UNITS[u].preset]); }
  function next() {
    setTries(tries + 1);
    if (step === 0) return unit && years ? go(1) : setError(unit ? "Pick how long you've been a nurse." : "Pick where you work now.");
    if (step === 1) return skills.length ? go(2) : setError("Tick at least one skill, so we have something to go on.");
    if (!goal) return setError("Pick what you'd like next. \"I'm not sure yet\" is fine too.");
    saveNurse({ profile: { unit: unit!, years: years!, skills, goal, wants } });
    if (talk) return router.replace("/nurse/match"); // so Back and reload show the results, not the first question again
    go(3);
  }
  // What was said fills in the same steps, for the nurse to check from the first one.
  function fromTalk(answers: Record<string, string>) {
    const h = hear(answers);
    setUnit(h.unit ?? null); setYears(h.years ?? null); setGoal(h.goal ?? null); setWants(h.wants);
    setSkills([...new Set([...(h.unit ? UNITS[h.unit].preset : []), ...h.skills])]);
    setEdited(h.skills.length > 0); setHeard(true); setTalking(false); go(0);
  }
  function clear() { saveNurse({ profile: null }); setUnit(null); setYears(null); setSkills([]); setGoal(null); setWants([]); setEdited(false); setHeard(false); go(0); }

  if (step === null) return <><h1>Find roles from your skills</h1><p className="ct-muted">Loading…</p></>;
  if (sample) return <Results profile={SAMPLE_PROFILE} sample heading={heading} onChange={() => { setSample(false); go(0); }} />;
  if (talking) return <><p className="ct-muted"><Link href="/nurse">← Open roles</Link></p><Talk onDone={fromTalk} onTap={() => { setTalking(false); go(0); }} /></>;
  if (step === 3) return <Results profile={{ unit: unit!, years: years!, skills, goal: goal!, wants }} heading={heading} onChange={() => go(0)} onClear={clear} />;

  return (
    <div className="ct-apply">
      <p className="ct-muted"><Link href="/nurse">← Open roles</Link></p>
      <div className="ct-progress" aria-hidden="true"><div style={{ width: `${((step + 1) / 3) * 100}%` }} /></div>
      <p className="ct-small ct-muted">Step {step + 1} of 3</p>
      <h1 ref={heading} tabIndex={-1}>{["Find roles from your skills", "What are you good at?", "What would you like next?"][step]}</h1>
      {error && <div ref={alert} tabIndex={-1} className="ct-callout ct-danger" role="alert"><p>{error}</p></div>}

      {step === 0 && (
        <>
          <p className="ct-lead">{heard ? "This is what we heard. Fix anything that's off, and fill in what we missed." : "Three quick steps, no account. Your answers stay in this browser, and the hospital doesn't see them."}</p>
          {!heard && <p className="ct-inline"><button type="button" className="ct-link ct-flush" onClick={() => { moved.current = true; setTalking(true); }}>Rather talk? Answer out loud</button><button type="button" className="ct-link ct-flush" onClick={() => { moved.current = true; setSample(true); }}>See a sample result</button></p>}
          <fieldset className="ct-fieldset">
            <legend>Where do you work now?</legend>
            <div className="ct-picks">
              {keys(UNITS).map((u) => <label key={u} className="ct-pick"><input type="radio" name="unit" checked={unit === u} onChange={() => chooseUnit(u)} /><span>{UNITS[u].label}</span></label>)}
            </div>
          </fieldset>
          <fieldset className="ct-fieldset">
            <legend>How long have you been a nurse?</legend>
            <div className="ct-picks">
              {keys(YEARS).map((y) => <label key={y} className="ct-pick"><input type="radio" name="years" checked={years === y} onChange={() => setYears(y)} /><span>{YEARS[y]}</span></label>)}
            </div>
          </fieldset>
        </>
      )}
      {step === 1 && (
        <>
          <p className="ct-lead">{heard ? "We ticked what we heard, plus what's common where you work. Change anything that isn't you." : !edited && skills.length > 0 ? "We ticked a few that are common where you work. Change anything that isn't you." : "Tick what you'd be comfortable doing on your first week."}</p>
          {SKILL_GROUPS.map((g) => (
            <fieldset key={g.title} className="ct-fieldset">
              <legend>{g.title}</legend>
              <div className="ct-picks">
                {g.skills.map((s) => <label key={s} className="ct-pick"><input type="checkbox" checked={skills.includes(s)} onChange={() => { setEdited(true); setSkills(toggle(skills, s)); }} /><span>{SKILLS[s]}</span></label>)}
              </div>
            </fieldset>
          ))}
        </>
      )}
      {step === 2 && (
        <>
        <fieldset className="ct-fieldset">
          <legend>In your career</legend>
          <div className="ct-picks">
            {keys(GOALS).map((g) => <label key={g} className="ct-pick"><input type="radio" name="goal" checked={goal === g} onChange={() => setGoal(g)} /><span>{GOALS[g]}</span></label>)}
          </div>
        </fieldset>
        <fieldset className="ct-fieldset">
          <legend>In your schedule (pick any, or none)</legend>
          <div className="ct-picks">
            {keys(WANTS).map((w) => <label key={w} className="ct-pick"><input type="checkbox" checked={wants.includes(w)} onChange={() => setWants(toggle(wants, w))} /><span>{WANTS[w]}</span></label>)}
          </div>
        </fieldset>
        </>
      )}
      <div className="ct-row">
        <button type="button" className="ct-btn" onClick={next}>{step === 2 ? "Show my roles" : "Next"}</button>
        {step > 0 && <button type="button" className="ct-link" onClick={() => go(step === 2 ? 1 : 0)}>Back</button>}
      </div>
    </div>
  );
}

function Results({ profile, sample, heading, onChange, onClear }: { profile: Profile; sample?: boolean; heading: React.RefObject<HTMLHeadingElement>; onChange: () => void; onClear?: () => void }) {
  const roles = rankRoles(ROLES, profile);
  const paths = suggestPaths(profile);
  const away = profile.goal === "off"; // then the jobs away from the bedside come first
  const open = (
      <section className="ct-section">
        <h2>Open now</h2>
      <ul className="ct-list ct-gap">
        {roles.map(({ role: r, match: m }) => (
          <li key={r.slug} className="ct-card ct-stack">
            <div>
              <h3 className="ct-first ct-strong"><Link href={`/nurse/${r.slug}`}>{r.title}</Link></h3>
              <p className="ct-muted">{pay(r)} · {r.shift.split(".")[0]}</p>
            </div>
            <p><b>You have {m.have.length} of the {m.have.length + m.build.length} skills this unit uses.</b></p>
            {m.have.length > 0 && <div><h3>You bring</h3><SkillLinksPlain skills={m.have} /></div>}
            {m.build.length > 0 && <div><h3>You could build</h3><SkillLinks skills={m.build} /></div>}
            {m.checks.length > 0 && <div><h3>Check before you apply</h3><ul className="ct-bullets">{m.checks.map((c) => <li key={c}>{c}</li>)}</ul></div>}
            <div className="ct-row">
              <Link className="ct-btn ct-ghost" href={`/nurse/${r.slug}`}>See the real job<span className="ct-sr">: {r.title}</span></Link>
            </div>
          </li>
        ))}
      </ul>
      </section>
  );
  const others = (
      <section className="ct-section">
        <h2>Other jobs at {HOSPITAL.name}</h2>
        <p className="ct-muted">Jobs in the same hospital that nurses often don&apos;t hear about. Open one to see a typical day and how it feels next to bedside. They&apos;re examples in this prototype, so you can&apos;t apply to them yet. Employers differ on degrees and certificates.</p>
        <ul className="ct-list ct-gap">
          {paths.map(({ path, have, build }) => (
            <li key={path.id} className="ct-card ct-stack">
              <div><h3 className="ct-first ct-strong"><Link href={`/nurse/jobs/${path.id}`}>{path.title}</Link></h3><p className="ct-muted">{path.what} {path.schedule}</p></div>
              <p><b>You have {have.length} of the {path.skills.length} skills it uses.</b></p>
              {have.length > 0 && <div><h3>You bring</h3><SkillLinksPlain skills={have} /></div>}
              {build.length > 0 && <div><h3>What to work on</h3><SkillLinks skills={build} /></div>}
              <div className="ct-row">
                <Link className="ct-btn ct-ghost" href={`/nurse/jobs/${path.id}`}>See a typical day<span className="ct-sr">: {path.title}</span></Link>
              </div>
            </li>
          ))}
        </ul>
        <p><Link href="/nurse/jobs">See all {PATHS.length} jobs</Link></p>
      </section>
  );
  return (
    <div className="ct-status">
      <div className="ct-headblock">
        <p className="ct-muted"><Link href="/nurse">← Open roles</Link></p>
        {sample && <p><span className="ct-chip ct-tag">Sample result</span></p>}
        <h1 ref={heading} tabIndex={-1}>Roles that use <span className="ct-accent">your skills</span></h1>
        {sample && <p>For a made-up nurse: med-surg for 3 to 5 years, wants to leave the bedside and work days with fewer weekends.</p>}
        <p className="ct-lead">We count the skills you ticked against what each job uses, and list the closest first. Nobody is scored, and you can apply to any open role.</p>
      </div>
      {away ? <>{others}{open}</> : <>{open}{others}</>}
      <p><Link href="/nurse/toolkit">See every 3-minute guide in the career toolkit</Link></p>
      <div className="ct-row">
        <button type="button" className="ct-btn ct-ghost" onClick={onChange}>{sample ? "Start with my own skills" : "Change my answers"}</button>
        {onClear && <button type="button" className="ct-link" onClick={onClear}>Clear my answers</button>}
      </div>
      {!sample && <p className="ct-small ct-muted">Your answers are kept in this browser only, until you clear them.</p>}
    </div>
  );
}

function SkillLinksPlain({ skills }: { skills: SkillId[] }) {
  return <ul className="ct-skilllist ct-has">{skills.map((s) => <li key={s}>{SKILLS[s]}</li>)}</ul>;
}
