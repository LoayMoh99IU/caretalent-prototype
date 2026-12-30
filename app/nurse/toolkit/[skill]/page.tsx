import Link from "next/link";
import { notFound } from "next/navigation";
import { NurseShell } from "@/components/proto/Shell";
import { ROLES } from "@/lib/demo";
import { GUIDES, PATHS, ROLE_MATCH, guideFor } from "@/lib/nurse";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ skill: g.skill }));
}

export default function GuidePage({ params }: { params: { skill: string } }) {
  const g = guideFor(params.skill);
  if (!g) notFound();
  const roles = ROLES.filter((r) => ROLE_MATCH[r.slug].skills.includes(g.skill));
  const paths = PATHS.filter((p) => p.skills.includes(g.skill));
  return (
    <NurseShell>
      <article className="ct-role">
        <div className="ct-headblock">
          <p className="ct-muted"><Link href="/nurse/toolkit">← Career toolkit</Link></p>
          <p><span className="ct-chip ct-tag">Idea we&apos;re testing</span></p>
          <h1>{g.title}</h1>
          <p className="ct-lead">{g.why}</p>
        </div>
        <section className="ct-section">
          <h2>Three things to do</h2>
          <ol className="ct-prepsteps">{g.steps.map((s) => <li key={s.do}><p><b>{s.do}.</b> {s.how}</p></li>)}</ol>
        </section>
        <section className="ct-card ct-section">
          <h2>How to say it in an interview</h2>
          <p>&ldquo;{g.say}&rdquo;</p>
          <p className="ct-small ct-muted">An example. Change it to what&apos;s true for you.</p>
        </section>
        <section className="ct-section">
          <h2>Where to go next</h2>
          <p>{g.next}</p>
        </section>
        <section className="ct-section">
          <h2>Where it helps</h2>
          <ul className="ct-bullets">
            {roles.map((r) => <li key={r.slug}><Link href={`/nurse/${r.slug}`}>{r.title}</Link>, open now</li>)}
            {paths.map((p) => <li key={p.id}><Link href={`/nurse/jobs/${p.id}`}>{p.title}</Link>, later on</li>)}
          </ul>
          <p><Link href="/nurse/match">See how your skills match the open roles</Link></p>
        </section>
        <p className="ct-small ct-muted">Career tips only, not clinical training. Your hospital&apos;s policies come first.</p>
      </article>
    </NurseShell>
  );
}
