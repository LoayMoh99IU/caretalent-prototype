import Link from "next/link";
import { NurseShell } from "@/components/proto/Shell";
import { Tile } from "@/components/proto/Art";
import { GUIDES, SENT_PAGES, SKILLS } from "@/lib/nurse";

export default function Toolkit() {
  return (
    <NurseShell>
      <div className="ct-headblock">
        <p className="ct-muted"><Link href="/nurse">← Open roles</Link></p>
        <p><span className="ct-chip ct-tag">Idea we&apos;re testing</span></p>
        <h1>Career <span className="ct-accent">toolkit</span></h1>
        <p className="ct-lead">Job postings list skills without saying how to get them. Each guide takes about 3 minutes and ends with something you can do this week.</p>
      </div>
      <p>Not sure where to start? <Link href="/nurse/match">Find roles from your skills</Link> first.</p>
      <ul className="ct-list">
        {GUIDES.map((g) => (
          <li key={g.skill}>
            <Link href={`/nurse/toolkit/${g.skill}`} className="ct-card ct-role-link">
              <Tile icon="book" />
              <span className="ct-role-text">
                <span className="ct-role-title">{g.title}</span>
                <span className="ct-muted">{SKILLS[g.skill]}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <section className="ct-section">
        <h2>Guides a hospital may send you</h2>
        <ul className="ct-bullets">{SENT_PAGES.map((g) => <li key={g.id}><Link href={`/nurse/guides/${g.id}`}>{g.title}</Link></li>)}</ul>
      </section>
      <p className="ct-small ct-muted">Career tips only, not clinical training. Your hospital&apos;s policies come first.</p>
    </NurseShell>
  );
}
