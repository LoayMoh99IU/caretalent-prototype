"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { HOSPITAL, load, roleBySlug } from "@/lib/demo";
import { CHECKLIST, PRACTICE_SECONDS, PREP, loadNurse, saveNurse } from "@/lib/nurse";
import Recorder, { Take } from "./Recorder";

export default function PrepGuide({ slug }: { slug: string }) {
  const r = roleBySlug(slug);
  const prep = PREP[r.slug];
  const [i, setI] = useState(0);
  const [take, setTake] = useState<Take | null>(null);
  const [recording, setRecording] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const [applied, setApplied] = useState(false);
  const question = useRef<HTMLHeadingElement>(null);
  const held = useRef<Take | null>(null);
  useEffect(() => { setTicked(loadNurse().ticked); setApplied(!!load().mineId); }, []);
  useEffect(() => () => { if (held.current) URL.revokeObjectURL(held.current.url); }, []);

  function keep(t: Take | null) { if (held.current) URL.revokeObjectURL(held.current.url); held.current = t; setTake(t); }
  function show(n: number) { keep(null); setI(n); setTimeout(() => question.current?.focus(), 0); }
  function tick(id: string) {
    const key = `${r.slug}:${id}`;
    const next = ticked.includes(key) ? ticked.filter((x) => x !== key) : [...ticked, key];
    setTicked(next); saveNurse({ ticked: next });
  }
  const q = prep.questions[i];
  const done = CHECKLIST.filter((c) => ticked.includes(`${r.slug}:${c.id}`)).length;

  return (
    <div className="ct-status">
      <div className="ct-headblock">
        <p className="ct-muted"><Link href={`/nurse/${r.slug}`}>← {r.title}</Link></p>
        <h1>Get ready for <span className="ct-accent">your interview</span></h1>
        <p className="ct-lead">{r.title} at {HOSPITAL.name}. General tips next to this hospital&apos;s own steps. Nothing here is scored, and the hospital can&apos;t see what you do on this page.</p>
      </div>

      <section className="ct-card ct-section">
        <h2>What will happen, and how to get ready</h2>
        <ol className="ct-prepsteps">
          {r.interview.map((s, n) => <li key={s}><p><b>{s}</b></p>{prep.tips[n] && <p className="ct-muted">{prep.tips[n]}</p>}</li>)}
        </ol>
      </section>

      <section className="ct-card ct-section">
        <h2>Practice out loud</h2>
        <p className="ct-muted">A good answer is a short true story: what was going on, what you had to do, what you did, and how it ended.</p>
        <div className="ct-prompt">
          <p className="ct-label">Question {i + 1} of {prep.questions.length}</p>
          <h3 className="ct-first ct-strong" ref={question} tabIndex={-1}>{q.q}</h3>
          <dl className="ct-dl">
            <dt>What they&apos;re listening for</dt><dd>{q.listen}</dd>
            <dt>How to build your answer</dt><dd>{q.build}</dd>
          </dl>
          <details key={i} className="ct-details"><summary>See a sample answer</summary><p>&ldquo;{q.sample}&rdquo;</p><p className="ct-small ct-muted">Made up. Use your own story.</p></details>
        </div>
        <Recorder key={i} kind="voice" max={PRACTICE_SECONDS} take={take} onChange={keep} onBusy={setRecording} noun="practice answer" />
        <p className="ct-small ct-muted">Record yourself and listen back, or just say it out loud. The recording stays in this tab and goes away when you move on. Leave out anything that could identify a patient.</p>
        <div className="ct-row">
          <button type="button" className="ct-btn" disabled={recording} onClick={() => show((i + 1) % prep.questions.length)}>{i + 1 < prep.questions.length ? "Next question" : "Start again"}</button>
          {i > 0 && <button type="button" className="ct-link" disabled={recording} onClick={() => show(i - 1)}>Previous question</button>}
        </div>
      </section>

      <section className="ct-card ct-section">
        <h2>Questions to ask them</h2>
        <p className="ct-muted">Asking shows you&apos;ve read the page, and the answers tell you if the job fits you.</p>
        <ul className="ct-bullets">{prep.ask.map((a) => <li key={a}>{a}</li>)}</ul>
      </section>

      <section className="ct-card ct-section">
        <h2>Your checklist</h2>
        <p className="ct-muted" aria-live="polite">{done === CHECKLIST.length ? "All done. You're ready." : `${done} of ${CHECKLIST.length} done. Your ticks stay in this browser.`}</p>
        <ul className="ct-list">
          {CHECKLIST.map((c) => (
            <li key={c.id}>
              <label className="ct-check"><input type="checkbox" checked={ticked.includes(`${r.slug}:${c.id}`)} onChange={() => tick(c.id)} /> <span>{c.text}</span></label>
            </li>
          ))}
        </ul>
        <p><Link href="/nurse/toolkit/teams">Interview on Teams? Read the 3-minute guide</Link></p>
      </section>

      <div className="ct-row">
        {applied ? <Link className="ct-btn ct-ghost" href="/nurse/status">Back to your application</Link> : <Link className="ct-btn ct-ghost" href={`/nurse/${r.slug}`}>Back to the role</Link>}
      </div>
    </div>
  );
}
