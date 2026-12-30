"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { REVIEWED, load, pay, reset, roleBySlug, save } from "@/lib/demo";
import { resetSamples, saveReview } from "@/lib/protoDb";

const OPEN = [
  { id: "diff", field: "Pay", label: "Night shift differential" },
  { id: "bonus", field: "Pay", label: "Sign-on bonus" },
  { id: "holiday", field: "Time", label: "Holiday rotation" },
  { id: "float", field: "Time", label: "Floating to other units" },
];

export default function Review() {
  const r = roleBySlug(REVIEWED);
  const [values, setValues] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [approved, setApproved] = useState(false);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [resetting, setResetting] = useState(false);

  async function resetDemo() {
    setResetting(true);
    setError("");
    try {
      await resetSamples();
    } catch {
      setResetting(false);
      setError("The sample applicants couldn't be reset just now. Check your connection and try again.");
      return;
    }
    reset();
    window.dispatchEvent(new Event("ct-reset"));
    setApproved(false); setDone({}); setValues({}); setNote(""); setResetting(false);
  }
  useEffect(() => setApproved(load().approved), []);
  const left = OPEN.filter((o) => !done[o.id]).length;

  async function approve() {
    setSending(true);
    setError("");
    try {
      await saveReview(r.slug, OPEN.map((o) => ({ id: o.id, label: o.label, value: (values[o.id] ?? "").trim() })), note);
      save({ approved: true, facts: Object.fromEntries(OPEN.map((o) => [o.id, (values[o.id] ?? "").trim()])) });
      setApproved(true);
    } catch {
      setError("The approval didn't save. Check your connection and try again.");
    }
    setSending(false);
  }

  if (approved) {
    return (
      <div className="ct-stack">
        <h1>ICU Night RN is with CareTalent for the final OK</h1>
        <ol className="ct-progress-steps" aria-label="Publishing steps">
          <li className="ct-done">You reviewed and approved</li>
          <li aria-current="step">CareTalent gives the final OK, usually within 1 business day</li>
          <li>Live on your careers site, with a link for each job board</li>
        </ol>
        <p className="ct-muted">We&apos;ll email you when it&apos;s live. Nothing goes public until both of you have approved it.</p>
        <div className="ct-row">
          <Link className="ct-btn" href="/nurse/icu-night-rn">Preview as a nurse</Link>
          <button className="ct-btn ct-ghost" type="button" disabled={resetting} onClick={resetDemo}>{resetting ? "Resetting…" : "Reset this demo"}</button>
        </div>
        {error && <p className="ct-small" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div className="ct-review">
      <div className="ct-head">
        <span className="ct-chip ct-flag">AI draft · needs your approval</span>
        <h1 className="ct-rule">{r.title}, Medical ICU</h1>
        <p className="ct-lead">Drafted from your job description and intake call. The AI used only the facts you gave; anything missing is marked To confirm instead of guessed.</p>
      </div>
      <div className="ct-split">
        <article className="ct-card ct-draft" aria-label="Role page draft">
          <section><h2 className="ct-label">Pay</h2><p className="ct-strong">{pay(r)}</p></section>
          <section><h2 className="ct-label">Shift</h2><p>{r.shift}</p></section>
          <section><h2 className="ct-label">Unit</h2><p>{r.unit}</p></section>
          <section><h2 className="ct-label">Nurse to patient ratio</h2><p>{r.ratio}</p></section>
          <section><h2 className="ct-label">A night on this unit</h2>{r.night.map((p) => <p key={p}>{p}</p>)}</section>
          {r.time.map((t) => <section key={t.id}><h2 className="ct-label">{t.label}</h2>{OPEN.some((o) => o.id === t.id) ? <p className="ct-muted">{!done[t.id] ? "To confirm" : values[t.id]}</p> : <p>{t.text}</p>}</section>)}
          <section><h2 className="ct-label">Who you&apos;d report to</h2><p>{r.lead.boss}</p></section>
          <section><h2 className="ct-label">How the team works</h2><p>{r.lead.team}</p></section>
        </article>
        <aside className="ct-card ct-panel" aria-label="Items to confirm">
          <h2>{left === 0 ? "Everything is confirmed" : `${left} item${left === 1 ? "" : "s"} to confirm`}</h2>
          <p className="ct-small ct-muted">Your answers show on the nurse page once you approve. Until then, this prototype shows sample ones there.</p>
          <ul className="ct-confirm">
            {OPEN.map((o) => (
              <li key={o.id} className={done[o.id] ? "ct-resolved" : ""}>
                <span className="ct-chip ct-flag">To confirm · {o.field}</span>
                <label className="ct-field">{o.label}
                  <input value={values[o.id] ?? ""} disabled={done[o.id]} placeholder="Type the fact, or mark not offered" onChange={(e) => setValues({ ...values, [o.id]: e.target.value })} />
                </label>
                <div className="ct-row">
                  {!done[o.id] ? (
                    <>
                      <button type="button" className="ct-btn ct-small" disabled={!(values[o.id] ?? "").trim()} onClick={() => setDone({ ...done, [o.id]: true })}>Confirm</button>
                      <button type="button" className="ct-btn ct-ghost ct-small" onClick={() => { setValues({ ...values, [o.id]: "Not offered" }); setDone({ ...done, [o.id]: true }); }}>Not offered</button>
                    </>
                  ) : (
                    <button type="button" className="ct-link" onClick={() => setDone({ ...done, [o.id]: false })}>Edit</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <label className="ct-field">Note for the CareTalent reviewer (optional)<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <button type="button" className="ct-btn ct-btn-wide" disabled={left > 0 || sending} onClick={approve}>
            {left > 0 ? `Approve (${left} left to confirm)` : sending ? "Sending…" : "Approve and send for final OK"}
          </button>
          {error && <p className="ct-small" role="alert">{error}</p>}
          <p className="ct-small ct-muted">CareTalent never ranks or scores applicants. Your team decides who moves forward.</p>
        </aside>
      </div>
    </div>
  );
}
