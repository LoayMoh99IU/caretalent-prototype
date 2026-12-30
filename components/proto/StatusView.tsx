"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Applicant, HOSPITAL, STATUS_LABEL, SentGuide, Status, load, roleBySlug, sendGuide } from "@/lib/demo";
import { sendable } from "@/lib/nurse";
import { getApplication } from "@/lib/protoDb";

const STEPS: { key: Status | "decision"; label: string }[] = [
  { key: "received", label: "Received" },
  { key: "qualified", label: "Reviewed" },
  { key: "interview", label: "Interview" },
  { key: "decision", label: "Decision" },
];

function reached(status: Status) {
  const order = { received: 0, qualified: 1, interview: 2, rejected: 3, hired: 3 } as const;
  return order[status];
}

export default function StatusView() {
  const [mine, setMine] = useState<Applicant | null | undefined>(undefined);
  const [error, setError] = useState(false);
  const [guide, setGuide] = useState<SentGuide | null>(null);
  useEffect(() => {
    const read = async () => {
      const id = load().mineId;
      if (!id) { setMine(null); return; }
      setGuide(load().guides[id] ?? null);
      try { setMine(await getApplication(id)); setError(false); } catch { setError(true); }
    };
    read();
    const t = setInterval(read, 8000);
    window.addEventListener("focus", read);
    return () => { clearInterval(t); window.removeEventListener("focus", read); };
  }, []);

  if (error && mine === undefined) return <p className="ct-muted" role="alert">We couldn&apos;t load your status just now. Refresh to try again.</p>;
  if (mine === undefined) return <p className="ct-muted">Loading…</p>;
  if (!mine) {
    return (
      <div className="ct-empty">
        <h1>No application yet</h1>
        <p className="ct-muted">Apply to a role first, and your private status page appears here.</p>
        <div className="ct-row">
          <Link className="ct-btn" href="/nurse/icu-night-rn">Open the ICU Night RN role</Link>
          <Link className="ct-btn ct-ghost" href="/nurse/sample">See a sample application</Link>
        </div>
      </div>
    );
  }
  return <Application mine={mine} guide={guide} onRead={(read) => { const next = { ...guide!, read }; sendGuide(mine.id, next); setGuide(next); }} />;
}

// A made-up nurse's application, for looking at this page without applying.
const SAMPLE: Applicant = { id: "sample", name: "Jamie Rivera", role: "icu-night-rn", source: "Careers site", fit: "passed", flags: [], status: "interview", days: 0 };
export function SampleStatus() {
  const [guide, setGuide] = useState<SentGuide>({ guide: "end-of-life", read: false, sample: true });
  return <Application mine={SAMPLE} sample guide={guide} onRead={(read) => setGuide({ ...guide, read })} />;
}

function Application({ mine, guide, onRead, sample }: { mine: Applicant; guide: SentGuide | null; onRead: (read: boolean) => void; sample?: boolean }) {
  const r = roleBySlug(mine.role);
  const sent = guide && sendable(guide.guide);
  const status = mine.status;
  const at = reached(status);

  return (
    <div className="ct-status">
      <div>
      {sample && <p className="ct-gapbelow"><span className="ct-chip ct-tag">Sample application</span></p>}
      <p className="ct-eyebrow">{sample ? "A made-up nurse, Jamie Rivera" : "Your application"}</p>
      <h1>{r.title} at {HOSPITAL.name}</h1>
      </div>
      <div className="ct-callout ct-pale ct-news" role="status">
        {status === "received" && <>Thanks, {mine.name.split(" ")[0]}. Your application arrived. The recruiter will update you within 24 hours, and we&apos;ve emailed you this private link (in the real product).</>}
        {status === "qualified" && <>Good news: the team reviewed your application and wants to move forward. Expect a call about next steps.</>}
        {status === "interview" && <>You&apos;re invited to interview. Check the prep guide below.</>}
        {status === "hired" && <>Congratulations, you have an offer. The recruiter will be in touch about your start date.</>}
        {status === "rejected" && <>The team decided not to move forward this time. Thank you for applying. You&apos;re welcome to apply to other roles.</>}
      </div>
      <ol className="ct-timeline" aria-label="Application progress">
        {STEPS.map((s, i) => (
          <li key={s.key} className={i <= at ? "ct-done" : ""} aria-current={i === at ? "step" : undefined}>
            <span className="ct-dot" aria-hidden="true" />
            <span>{s.key === "decision" && (status === "hired" || status === "rejected") ? STATUS_LABEL[status] : s.label}</span>
          </li>
        ))}
      </ol>
      {sent && status !== "rejected" && status !== "hired" && (
        <section className="ct-card ct-section" aria-labelledby="sent">
          {guide.sample && <p><span className="ct-chip ct-tag">Sample</span></p>}
          <h2 id="sent">Your recruiter sent you a short guide</h2>
          <p><Link href={sent.href(r.slug)}>{sent.label}</Link>. {sent.why}</p>
          <label className="ct-check"><input type="checkbox" checked={guide.read} onChange={(e) => onRead(e.target.checked)} /> I&apos;ve read it</label>
          <p className="ct-small ct-muted">Your recruiter sees when you&apos;ve read it, so you can start the interview with your questions.</p>
        </section>
      )}
      <section className="ct-card ct-section">
        <h2>Interview prep for {r.title}</h2>
        <h3>What to expect</h3>
        <ol className="ct-steps">{r.interview.map((s) => <li key={s}>{s}</li>)}</ol>
        <p>Your prep guide has a tip for each step, practice questions you can answer out loud, questions to ask them, and a checklist.</p>
        <div className="ct-row"><Link className={`ct-btn ${status === "interview" ? "" : "ct-ghost"}`} href={`/nurse/${r.slug}/prep`}>Open your prep guide</Link></div>
      </section>
    </div>
  );
}
