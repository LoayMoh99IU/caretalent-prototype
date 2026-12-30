import Link from "next/link";
import { NurseShell } from "./Shell";
import { HOSPITAL, ROLES, pay } from "@/lib/demo";

export default function OpenRoles() {
  return (
    <NurseShell>
      <h1>Open nursing roles at {HOSPITAL.name}</h1>
      <p className="ct-lead">{HOSPITAL.city}, {HOSPITAL.state}. Every page shows the pay, the shift and what the work is really like.</p>
      <ul className="ct-list">
        {ROLES.map((r) => (
          <li key={r.slug}>
            <Link href={`/nurse/${r.slug}`} className="ct-card ct-role-link">
              <span className="ct-role-title">{r.title}</span>
              <span className="ct-muted">{pay(r)} · {r.shift.split(".")[0]}</span>
            </Link>
          </li>
        ))}
      </ul>
      <section className="ct-section">
        <h2>Not sure which one fits?</h2>
        <Link href="/nurse/match" className="ct-card ct-role-link">
          <span className="ct-role-title">Start from your skills</span>
          <span className="ct-muted">Tell us what you&apos;re good at, and see which roles use it and what you could build. Three quick steps, no account.</span>
        </Link>
        <Link href="/nurse/talk" className="ct-card ct-role-link">
          <span className="ct-role-title">Rather talk than type?</span>
          <span className="ct-muted">Answer four questions out loud, and we&apos;ll fill in the steps for you to check.</span>
        </Link>
        <Link href="/nurse/toolkit" className="ct-card ct-role-link">
          <span className="ct-role-title">Career toolkit</span>
          <span className="ct-muted">3-minute guides to skills that job postings ask for. An idea we&apos;re testing.</span>
        </Link>
        <p><Link href="/nurse/sample">See what happens after you apply, with a sample application</Link></p>
      </section>
    </NurseShell>
  );
}
