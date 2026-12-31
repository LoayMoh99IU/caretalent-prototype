import Link from "next/link";
import { Icon, PathArt, Tile } from "./Art";
import { NurseShell } from "./Shell";
import { HOSPITAL, ROLES, pay } from "@/lib/demo";

const ROLE_ICON: Record<string, Icon> = { "icu-night-rn": "pulse", "ed-rn": "cross", "med-surg-night-rn": "moon" };

export default function OpenRoles() {
  return (
    <NurseShell>
      <div className="ct-heroart">
        <div>
          <h1><span className="ct-accent">Open nursing roles</span> at {HOSPITAL.name}</h1>
          <p className="ct-lead">{HOSPITAL.city}, {HOSPITAL.state}. Every page shows the pay, the shift and what the work is really like.</p>
        </div>
        <PathArt />
      </div>
      <ul className="ct-list">
        {ROLES.map((r) => (
          <li key={r.slug}>
            <Link href={`/nurse/${r.slug}`} className="ct-card ct-role-link">
              <Tile icon={ROLE_ICON[r.slug]} />
              <span className="ct-role-text">
                <span className="ct-role-title">{r.title}</span>
                <span className="ct-muted"><b>{pay(r)}</b> · {r.shift.split(".")[0]}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <section className="ct-section">
        <h2>Not sure which one fits?</h2>
        <Link href="/nurse/match" className="ct-card ct-role-link">
          <Tile icon="steps" />
          <span className="ct-role-text">
            <span className="ct-role-title">Start from your skills</span>
            <span className="ct-muted">Tell us what you&apos;re good at, and see which roles use it and what you could build. Three quick steps, no account.</span>
          </span>
        </Link>
        <Link href="/nurse/jobs" className="ct-card ct-role-link">
          <Tile icon="sun" />
          <span className="ct-role-text">
            <span className="ct-role-title">Curious about other nursing jobs?</span>
            <span className="ct-muted">A typical day as a case manager, clinic nurse and four more, and how each one feels next to bedside.</span>
          </span>
        </Link>
        <Link href="/nurse/talk" className="ct-card ct-role-link">
          <Tile icon="mic" />
          <span className="ct-role-text">
            <span className="ct-role-title">Rather talk than type?</span>
            <span className="ct-muted">Answer four questions out loud, and we&apos;ll fill in the steps for you to check.</span>
          </span>
        </Link>
        <Link href="/nurse/toolkit" className="ct-card ct-role-link">
          <Tile icon="book" />
          <span className="ct-role-text">
            <span className="ct-role-title">Career toolkit</span>
            <span className="ct-muted">3-minute guides to skills that job postings ask for. An idea we&apos;re testing.</span>
          </span>
        </Link>
        <p><Link href="/nurse/sample">See what happens after you apply, with a sample application</Link></p>
      </section>
    </NurseShell>
  );
}
