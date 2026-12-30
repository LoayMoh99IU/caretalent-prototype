"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import { BOARDS, Board, HOSPITAL, load, roleBySlug, save, sendGuide } from "@/lib/demo";
import { HOSPITAL_PROMISES, RESUME_PROMPTS, RESUME_SECONDS, SAMPLE_GUIDE, clock, jobTerms } from "@/lib/nurse";
import { apply } from "@/lib/protoDb";
import Recorder, { Take } from "./Recorder";
import SampleVoice from "./SampleVoice";
import { showAlert } from "./showAlert";

type Answers = Record<string, "yes" | "no" | undefined>;
type ResumeKind = "file" | "voice" | "video";
const RESUME_KINDS: { id: ResumeKind; label: string; hint: string }[] = [
  { id: "file", label: "Upload a resume", hint: "PDF or Word, up to 5 MB." },
  { id: "voice", label: "Record your voice", hint: "No resume needed. Four short questions, up to 3 minutes." },
  { id: "video", label: "Record a video", hint: "The same questions, on camera. Only if you'd like to." },
];

export default function ApplyFlow({ slug }: { slug: string }) {
  const r = roleBySlug(slug);
  const router = useRouter();
  const [step, setStep] = useState(0); // 0..fit.length-1 = questions, fit.length = the commitment form, fit.length+1 = details
  const [answers, setAnswers] = useState<Answers>({});
  const [discuss, setDiscuss] = useState<string[]>([]); // parts of the job the nurse wants to talk about first
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [license, setLicense] = useState("");
  const [file, setFile] = useState("");
  const [resume, setResume] = useState<ResumeKind>("file");
  const [takes, setTakes] = useState<{ voice: Take | null; video: Take | null }>({ voice: null, video: null });
  const [recording, setRecording] = useState(false);
  const held = useRef(takes);
  held.current = takes;
  // Recordings live in this tab only; leaving the page (or sending) lets them go.
  useEffect(() => () => { for (const t of Object.values(held.current)) if (t) URL.revokeObjectURL(t.url); }, []);
  const [terms, setTerms] = useState(false);
  const [source, setSource] = useState<Board>("Unknown source");
  const [tracked, setTracked] = useState<Board | null>(null);
  useEffect(() => { const b = load().arrivedFrom; if (b) { setSource(b); setTracked(b); } }, []);
  const [errors, setErrors] = useState<string[]>([]);
  const [sending, setSending] = useState(false);

  // Each step starts at its heading, and errors are brought into view.
  const box = useRef<HTMLDivElement>(null);
  const alert = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) { moved.current = step > 0; if (!moved.current) return; }
    box.current?.querySelector("h1")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);
  useEffect(() => { if (errors.length) showAlert(alert.current); }, [errors]);

  const total = r.fit.length + 2;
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
    if (recording) errs.push("Stop your recording first.");
    else if (resume === "file" && !file) errs.push("Add your resume as a PDF or Word file, or record one instead.");
    else if (resume !== "file" && !takes[resume]) errs.push(`Record your ${resume} resume, or pick another way to share it.`);
    if (!terms) errs.push("Agree to the terms to send your application.");
    setErrors(errs);
    if (errs.length) return;
    setSending(true);
    const flags = r.fit.filter((f) => f.kind === "soft" && answers[f.id] === "no").map((f) => "No to: " + f.text.replace(/^Do you have |^Can you /, "").replace(/\?$/, ""));
    const take = resume === "file" ? null : takes[resume];
    // Only this description is saved. The recording itself is never sent anywhere.
    const resumeName = take ? `${take.video ? "Video" : "Voice"} resume, ${clock(take.seconds)} (not uploaded in this prototype)` : file;
    if (discuss.length) flags.push("Wants to talk about: " + discuss.join(", "));
    try {
      const id = await apply({ name: name.trim(), email: email.trim(), phone, license, resumeName, role: r.slug, source, flags });
      save({ mineId: id, mineSource: source, arrivedFrom: null });
      sendGuide(id, { guide: SAMPLE_GUIDE[r.slug], read: false, sample: true });
      router.push("/nurse/status");
    } catch {
      setSending(false);
      setErrors(["We couldn't send your application just now. Check your connection and try again."]);
    }
  }

  return (
    <div className="ct-apply" ref={box}>
      <p className="ct-muted"><Link href={`/nurse/${r.slug}`}>← {r.title}</Link></p>
      <div className="ct-progress" aria-hidden="true"><div style={{ width: `${((Math.min(step, total - 1) + 1) / total) * 100}%` }} /></div>
      <p className="ct-small ct-muted">Step {Math.min(step, total - 1) + 1} of {total}</p>

      {step < r.fit.length ? (
        <section aria-live="polite">
          <h1 className="ct-q" tabIndex={-1}>{q.text}</h1>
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
      ) : step === r.fit.length ? (
        <section>
          <h1 className="ct-q" tabIndex={-1}>Does this job work for you?</h1>
          <p className="ct-muted">Both sides say yes to the basics first, so nobody is surprised later. It isn&apos;t a contract, and you can change your mind.</p>
          <div className="ct-form">
            {jobTerms(r).map((t) => (
              <div key={t.id} className="ct-card ct-stack">
                <div><h2 className="ct-label">{t.label}</h2><p>{t.text}</p></div>
                <label className="ct-check"><input type="checkbox" checked={discuss.includes(t.id)} onChange={() => setDiscuss(discuss.includes(t.id) ? discuss.filter((x) => x !== t.id) : [...discuss, t.id])} /> I&apos;d like to talk about this</label>
              </div>
            ))}
            <div className="ct-card">
              <h2 className="ct-label">What they ask for</h2>
              <ul className="ct-bullets">{r.fit.map((f) => <li key={f.id}>{f.text} <b>You said {answers[f.id]}.</b></li>)}</ul>
            </div>
            <div className="ct-callout ct-pale">
              <p><b>What {HOSPITAL.name} promises you</b></p>
              <ul>{HOSPITAL_PROMISES.map((p) => <li key={p}>{p}</li>)}</ul>
              <p className="ct-small">Sample wording for this prototype.</p>
            </div>
          </div>
          <div className="ct-row">
            <button type="button" className="ct-btn" onClick={() => setStep(step + 1)}>{discuss.length ? "Continue, and talk about it first" : "Yes, this works for me"}</button>
            <button type="button" className="ct-link" onClick={() => setStep(step - 1)}>Back</button>
          </div>
          <p className="ct-small ct-muted">{discuss.length ? "The recruiter sees what you'd like to talk about. It doesn't stop your application." : "Not for you? "}{!discuss.length && <Link href="/nurse">See other roles</Link>}</p>
        </section>
      ) : (
        <form onSubmit={submit} noValidate>
          <h1 className="ct-q" tabIndex={-1}>Your details</h1>
          {errors.length > 0 && (
            <div className="ct-callout ct-danger" role="alert" ref={alert} tabIndex={-1}>
              <p><b>Please fix {errors.length === 1 ? "this" : "these"}:</b></p>
              <ul>{errors.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
          <div className="ct-form">
            <label className="ct-field">Full name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
            <label className="ct-field">Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
            <label className="ct-field">Phone (optional)<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></label>
            <label className="ct-field">RN license number<input value={license} onChange={(e) => setLicense(e.target.value)} /></label>
            <fieldset className="ct-fieldset" disabled={recording}>
              <legend>Your resume</legend>
              <div className="ct-picks ct-picks-1">
                {RESUME_KINDS.map((k) => (
                  <label key={k.id} className="ct-pick">
                    <input type="radio" name="resume" checked={resume === k.id} onChange={() => setResume(k.id)} />
                    <span>{k.label}<span className="ct-small ct-muted ct-block">{k.hint}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
            {resume === "file" ? (
              <label className="ct-field">Resume file
                <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFile(e.target.files?.[0]?.name ?? "")} />
                {file && <span className="ct-small ct-muted">{file} is added.</span>}
              </label>
            ) : (
              <div className="ct-card ct-stack">
                <div>
                  <h2>Your {resume} resume</h2>
                  <p className="ct-muted ct-small">We&apos;ll show these one at a time while you record. Skip any you like.</p>
                </div>
                {!recording && <ol className="ct-steps">{RESUME_PROMPTS.map((p) => <li key={p}>{p}</li>)}</ol>}
                {!recording && !takes[resume] && <SampleVoice />}
                <Recorder key={resume} kind={resume} max={RESUME_SECONDS} prompts={RESUME_PROMPTS} noun={`${resume} resume`} take={takes[resume]} onBusy={setRecording}
                  onChange={(t) => { const old = takes[resume]; if (old) URL.revokeObjectURL(old.url); setTakes({ ...takes, [resume]: t }); }} />
                <p className="ct-small ct-muted">In this prototype your recording stays in this browser tab. It isn&apos;t uploaded, the hospital can&apos;t play it, and it&apos;s gone once you send or close the page.</p>
              </div>
            )}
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
            <button type="button" className="ct-link" disabled={recording} onClick={() => setStep(step - 1)}>Back</button>
          </div>
          <p className="ct-small ct-muted">{resume === "file" ? "Your resume file isn't uploaded in this prototype; only its name is saved." : "Only a note that you recorded a resume, and how long it is, gets saved."}</p>
        </form>
      )}
    </div>
  );
}
