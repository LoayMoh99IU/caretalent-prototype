"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Applicant, HOSPITAL, STATUS_LABEL, Status, load, roleBySlug } from "@/lib/demo";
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
  useEffect(() => {
    const read = async () => {
      const id = load().mineId;
      if (!id) { setMine(null); return; }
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
        <Link className="ct-btn" href="/nurse/icu-night-rn">Open the ICU Night RN role</Link>
      </div>
    );
  }
  const r = roleBySlug(mine.role);
  const status = mine.status;
  const at = reached(status);

  return (
    <div className="ct-status">
      <p className="ct-eyebrow">Your application</p>
      <h1>{r.title} at {HOSPITAL.name}</h1>
      <div className="ct-callout ct-good" role="status">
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
      <section className="ct-card ct-section">
        <h2>Interview prep for {r.title}</h2>
        <p className="ct-muted ct-small">Written from the hospital&apos;s own interview steps and checked by a person before it&apos;s shown.</p>
        <h3>What to expect</h3>
        <ol className="ct-steps">{r.interview.map((s) => <li key={s}>{s}</li>)}</ol>
        <h3>Practice questions</h3>
        <ul>
          <li>Tell us about a patient whose condition changed quickly on your shift. What did you notice first, and what did you do?</li>
          <li>How do you prioritize when two patients need you at the same time?</li>
          <li>What do you need from a charge nurse on a hard night?</li>
        </ul>
        <h3>What to bring</h3>
        <p>Your license number, BLS and ACLS cards, and two references with phone numbers.</p>
      </section>
      <p className="ct-small ct-muted">Try it: open the <Link href="/recruiter/applicants">recruiter view</Link>, change your status, then come back here.</p>
    </div>
  );
}
