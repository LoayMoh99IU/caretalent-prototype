import Link from "next/link";
import { NurseShell } from "@/components/proto/Shell";
import { GUIDES, SKILLS } from "@/lib/nurse";

export default function Toolkit() {
  return (
    <NurseShell>
      <div>
        <p className="ct-muted"><Link href="/nurse">← Open roles</Link></p>
        <p><span className="ct-chip ct-flag">Idea we&apos;re testing</span></p>
        <h1>Career toolkit</h1>
        <p className="ct-lead">Job postings list skills without saying how to get them. Each guide takes about 3 minutes and ends with something you can do this week.</p>
      </div>
      <p>Not sure where to start? <Link href="/nurse/match">Find roles from your skills</Link> first.</p>
      <ul className="ct-list">
        {GUIDES.map((g) => (
          <li key={g.skill}>
            <Link href={`/nurse/toolkit/${g.skill}`} className="ct-card ct-role-link">
              <span className="ct-role-title">{g.title}</span>
              <span className="ct-muted">{SKILLS[g.skill]}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="ct-small ct-muted">Career tips only, not clinical training. Your hospital&apos;s policies come first.</p>
    </NurseShell>
  );
}
