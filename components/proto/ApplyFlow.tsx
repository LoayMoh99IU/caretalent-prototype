"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { BOARDS, Board, load, roleBySlug, save } from "@/lib/demo";
import { apply } from "@/lib/protoDb";

type Answers = Record<string, "yes" | "no" | undefined>;

export default function ApplyFlow({ slug }: { slug: string }) {
  const r = roleBySlug(slug);
  const router = useRouter();
  const [step, setStep] = useState(0); // 0..fit.length-1 = questions, fit.length = details
  const [answers, setAnswers] = useState<Answers>({});
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [license, setLicense] = useState("");
  const [file, setFile] = useState("");
  const [terms, setTerms] = useState(false);
  const [source, setSource] = useState<Board>("Unknown source");
  const [tracked, setTracked] = useState<Board | null>(null);
  useEffect(() => { const b = load().arrivedFrom; if (b) { setSource(b); setTracked(b); } }, []);
  const [errors, setErrors] = useState<string[]>([]);
  const [sending, setSending] = useState(false);

  const total = r.fit.length + 1;
  const q = r.fit[step];
  const blocked = answers.license === "no";

  function answer(v: "yes" | "no") {
    const next = { ...answers, [q.id]: v };
    setAnswers(next);
    if (q.kind === "license" && v === "no") return; // stays on screen with the explanation
    setStep(step + 1);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: string[] = [];
    if (!name.trim()) errs.push("Enter your full name.");
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.push("Enter an email address like name@example.com.");
    if (!license.trim()) errs.push("Enter your RN license number.");
    if (!file) errs.push("Add your resume as a PDF or Word file.");
    if (!terms) errs.push("Agree to the terms to send your application.");
    setErrors(errs);
    if (errs.length) return;
    setSending(true);
    const flags = r.fit.filter((f) => f.kind === "soft" && answers[f.id] === "no").map((f) => "No to: " + f.text.replace(/^Do you have |^Can you /, "").replace(/\?$/, ""));
    try {
      const id = await apply({ name: name.trim(), email: email.trim(), phone, license, resumeName: file, role: r.slug, source, flags });
      save({ mineId: id, mineSource: source, arrivedFrom: null });
      router.push("/nurse/status");
    } catch {
      setSending(false);
      setErrors(["We couldn't send your application just now. Check your connection and try again."]);
    }
  }

  return (
    <div className="ct-apply">
      <p className="ct-muted"><Link href={`/nurse/${r.slug}`}>← {r.title}</Link></p>
      <div className="ct-progress" aria-hidden="true"><div style={{ width: `${((Math.min(step, total - 1) + 1) / total) * 100}%` }} /></div>
      <p className="ct-small ct-muted">Step {Math.min(step, total - 1) + 1} of {total}</p>

      {step < r.fit.length ? (
        <section aria-live="polite">
          <h1 className="ct-q">{q.text}</h1>
          {blocked && q.kind === "license" ? (
            <div className="ct-callout ct-danger" role="alert">
              <p><b>This role needs an active RN license in Indiana or a compact state.</b> You can&apos;t apply yet, but you&apos;re welcome to look at other roles, or come back once your license is active.</p>
              <div className="ct-row">
                <Link className="ct-btn ct-ghost" href="/nurse">See other roles</Link>
                <button className="ct-btn ct-ghost" type="button" onClick={() => setAnswers({ ...answers, license: undefined })}>Change my answer</button>
              </div>
            </div>
          ) : (
            <>
              {q.kind === "soft" && <p className="ct-muted">Either answer is fine. A &ldquo;No&rdquo; just tells the team what to ask you about.</p>}
              <div className="ct-choices">
                <button type="button" className="ct-choice" onClick={() => answer("yes")}>Yes</button>
                <button type="button" className="ct-choice" onClick={() => answer("no")}>No</button>
              </div>
            </>
          )}
          {step > 0 && <button type="button" className="ct-link" onClick={() => setStep(step - 1)}>Back</button>}
        </section>
      ) : (
        <form onSubmit={submit} noValidate>
          <h1 className="ct-q">Your details</h1>
          {errors.length > 0 && (
            <div className="ct-callout ct-danger" role="alert">
              <p><b>Please fix {errors.length === 1 ? "this" : "these"}:</b></p>
              <ul>{errors.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
          <div className="ct-form">
            <label className="ct-field">Full name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
            <label className="ct-field">Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
            <label className="ct-field">Phone (optional)<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></label>
            <label className="ct-field">RN license number<input value={license} onChange={(e) => setLicense(e.target.value)} /></label>
            <label className="ct-field">Resume (PDF or Word, up to 5 MB)
              <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFile(e.target.files?.[0]?.name ?? "")} />
            </label>
            <label className="ct-field">For this demo: where did you find this job?
              <select value={source} onChange={(e) => setSource(e.target.value as Board)}>
                {BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
                <option value="Unknown source">I don&apos;t remember</option>
              </select>
              {tracked ? <span className="ct-small ct-muted">Filled in from the {tracked} link you used.</span> : null}
            </label>
            <label className="ct-check"><input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} /> I agree to the candidate terms and privacy notice (sample text in this prototype).</label>
          </div>
          <div className="ct-row">
            <button type="submit" className="ct-btn" disabled={sending}>{sending ? "Sending…" : "Send application"}</button>
            <button type="button" className="ct-link" onClick={() => setStep(step - 1)}>Back</button>
          </div>
          <p className="ct-small ct-muted">Your resume file isn&apos;t uploaded in this prototype; only its name is saved.</p>
        </form>
      )}
    </div>
  );
}
