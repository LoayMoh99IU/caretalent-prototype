import Link from "next/link";
import { notFound } from "next/navigation";
import { NurseShell } from "@/components/proto/Shell";
import { SkillLinks } from "@/components/proto/SkillMatch";
import { HOSPITAL } from "@/lib/demo";
import { FEEL, PATHS, pathById } from "@/lib/nurse";

export function generateStaticParams() {
  return PATHS.map((p) => ({ id: p.id }));
}

export default function JobPage({ params }: { params: { id: string } }) {
  const p = pathById(params.id);
  if (!p) notFound();
  return (
    <NurseShell>
      <article className="ct-role">
        <div className="ct-headblock">
          <p className="ct-muted"><Link href="/nurse/jobs">← Other jobs nurses do here</Link></p>
          <p><span className="ct-chip ct-tag">Sample job</span></p>
          <h1>{p.title}</h1>
          <p className="ct-lead">{p.what} {p.schedule}</p>
        </div>
        <section className="ct-section">
          <h2>A typical day</h2>
          <dl className="ct-card ct-day">{p.day.map((d) => <div key={d.time}><dt>{d.time}</dt><dd>{d.text}</dd></div>)}</dl>
        </section>
        <section className="ct-section">
          <h2>How it feels next to bedside</h2>
          <div className="ct-card ct-stack">
            {FEEL.map((f) => <div key={f.id}><h3 className="ct-label">{f.label}</h3><p>{p.feel[f.id]}</p></div>)}
          </div>
        </section>
        <section className="ct-section">
          <h2>What people don&apos;t expect</h2>
          <ul className="ct-bullets">{p.surprise.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
        <section className="ct-section">
          <h2>Skills it uses</h2>
          <p className="ct-muted">Links open a 3-minute guide.</p>
          <SkillLinks skills={p.skills} />
          <p><Link href="/nurse/match">See how your skills match</Link></p>
        </section>
        <p className="ct-small ct-muted">An example at a made-up hospital, so you can&apos;t apply to it yet. A real page would be checked by someone who does this job at {HOSPITAL.name}.</p>
      </article>
    </NurseShell>
  );
}
