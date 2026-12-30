"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ROLES, pay } from "@/lib/demo";
import { Profile, SKILLS, SKILL_GROUPS, SkillId, UNITS, UnitId, WANTS, WantId, YEARS, YearsId, guideFor, loadNurse, rankRoles, saveNurse, suggestPaths } from "@/lib/nurse";

const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[];
const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

export function SkillLinks({ skills }: { skills: SkillId[] }) {
  return (
    <ul className="ct-skilllist">
      {skills.map((s) => <li key={s}>{guideFor(s) ? <Link href={`/nurse/toolkit/${s}`}>{SKILLS[s]}</Link> : SKILLS[s]}</li>)}
    </ul>
  );
}

export default function SkillMatch() {
  const [step, setStep] = useState<0 | 1 | 2 | 3 | null>(null); // 3 = results, null = not read from this browser yet
  const [unit, setUnit] = useState<UnitId | null>(null);
  const [years, setYears] = useState<YearsId | null>(null);
  const [skills, setSkills] = useState<SkillId[]>([]);
  const [wants, setWants] = useState<WantId[]>([]);
  const [edited, setEdited] = useState(false); // the nurse changed the ticks, so a new unit doesn't overwrite them
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  function fill(p: Profile) { setUnit(p.unit); setYears(p.years); setSkills(p.skills); setWants(p.wants); setEdited(true); }
  useEffect(() => { const { profile } = loadNurse(); if (profile) { fill(profile); setStep(3); } else setStep(0); }, []);
  // Moving between steps puts the reader at the new heading.
  useEffect(() => { if (moved.current) { heading.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); } }, [step]);

  function go(to: 0 | 1 | 2 | 3) { moved.current = true; setError(""); setStep(to); }
  function chooseUnit(u: UnitId) { setUnit(u); if (!edited) setSkills([...UNITS[u].preset]); }
  function next() {
    if (step === 0) return unit && years ? go(1) : setError(unit ? "Pick how long you've been a nurse." : "Pick where you work now.");
    if (step === 1) return skills.length ? go(2) : setError("Tick at least one skill, so we have something to go on.");
    saveNurse({ profile: { unit: unit!, years: years!, skills, wants } });
    go(3);
  }
  function clear() { saveNurse({ profile: null }); setUnit(null); setYears(null); setSkills([]); setWants([]); setEdited(false); go(0); }

  if (step === null) return <><h1>Find roles from your skills</h1><p className="ct-muted">Loading…</p></>;
  if (step === 3) return <Results profile={{ unit: unit!, years: years!, skills, wants }} heading={heading} onChange={() => go(0)} onClear={clear} />;

  return (
    <div className="ct-apply">
      <p className="ct-muted"><Link href="/nurse">← Open roles</Link></p>
      <div className="ct-progress" aria-hidden="true"><div style={{ width: `${((step + 1) / 3) * 100}%` }} /></div>
      <p className="ct-small ct-muted">Step {step + 1} of 3</p>
      <h1 ref={heading} tabIndex={-1}>{["Find roles from your skills", "What are you good at?", "What would you like next?"][step]}</h1>
      {error && <div className="ct-callout ct-danger" role="alert"><p>{error}</p></div>}

      {step === 0 && (
        <>
          <p className="ct-lead">Three quick steps, no account. Your answers stay in this browser, and the hospital doesn&apos;t see them.</p>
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
          <p className="ct-lead">{!edited && skills.length > 0 ? "We ticked a few that are common where you work. Change anything that isn't you." : "Tick what you'd be comfortable doing on your first week."}</p>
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
        <fieldset className="ct-fieldset">
          <legend>Pick any that matter to you, or none</legend>
          <div className="ct-picks">
            {keys(WANTS).map((w) => <label key={w} className="ct-pick"><input type="checkbox" checked={wants.includes(w)} onChange={() => setWants(toggle(wants, w))} /><span>{WANTS[w]}</span></label>)}
          </div>
        </fieldset>
      )}
      <div className="ct-row">
        <button type="button" className="ct-btn" onClick={next}>{step === 2 ? "Show my roles" : "Next"}</button>
        {step > 0 && <button type="button" className="ct-link" onClick={() => go(step === 2 ? 1 : 0)}>Back</button>}
      </div>
    </div>
  );
}

function Results({ profile, heading, onChange, onClear }: { profile: Profile; heading: React.RefObject<HTMLHeadingElement>; onChange: () => void; onClear: () => void }) {
  const roles = rankRoles(ROLES, profile);
  const paths = suggestPaths(profile);
  return (
    <div className="ct-status">
      <div>
        <p className="ct-muted"><Link href="/nurse">← Open roles</Link></p>
        <h1 ref={heading} tabIndex={-1}>Roles that use your skills</h1>
        <p className="ct-lead">We count the skills you ticked against what each unit uses, and list the closest first. Nobody is scored, and you can apply to any of them.</p>
      </div>
      <ul className="ct-list ct-gap">
        {roles.map(({ role: r, match: m }) => (
          <li key={r.slug} className="ct-card ct-stack">
            <div>
              <h2><Link href={`/nurse/${r.slug}`}>{r.title}</Link></h2>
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
      <section className="ct-section">
        <p><span className="ct-chip ct-flag">Idea we&apos;re testing</span></p>
        <h2>Where your skills could take you</h2>
        <p className="ct-muted">Kinds of jobs to grow into, not openings. Employers differ on degrees and certificates, so check each posting.</p>
        <ul className="ct-list ct-gap">
          {paths.map(({ path, have, build }) => (
            <li key={path.id} className="ct-card ct-stack">
              <div><h3 className="ct-first">{path.title}</h3><p className="ct-muted">{path.what}</p></div>
              {have.length > 0 && <div><h3>You already have</h3><SkillLinksPlain skills={have} /></div>}
              {build.length > 0 && <div><h3>What to work on</h3><SkillLinks skills={build} /></div>}
            </li>
          ))}
        </ul>
        <p><Link href="/nurse/toolkit">See every 3-minute guide in the career toolkit</Link></p>
      </section>
      <div className="ct-row">
        <button type="button" className="ct-btn ct-ghost" onClick={onChange}>Change my answers</button>
        <button type="button" className="ct-link" onClick={onClear}>Clear my answers</button>
      </div>
      <p className="ct-small ct-muted">Your answers are kept in this browser only, until you clear them.</p>
    </div>
  );
}

function SkillLinksPlain({ skills }: { skills: SkillId[] }) {
  return <ul className="ct-skilllist ct-has">{skills.map((s) => <li key={s}>{SKILLS[s]}</li>)}</ul>;
}
