import Link from "next/link";
import { NurseShell } from "@/components/proto/Shell";
import RoleSkills from "@/components/proto/RoleSkills";
import RoleTime from "@/components/proto/RoleTime";
import ShiftVideo from "@/components/proto/ShiftVideo";
import SourceTracker from "@/components/proto/SourceTracker";
import { HOSPITAL, ROLES, jobPosting, pay, roleBySlug } from "@/lib/demo";

export function generateStaticParams() {
  return ROLES.map((r) => ({ slug: r.slug }));
}

export default function RolePage({ params }: { params: { slug: string } }) {
  const r = roleBySlug(params.slug);
  const others = ROLES.filter((o) => o.slug !== r.slug);
  return (
    <NurseShell>
      <SourceTracker />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPosting(r)) }} />
      <article className="ct-role">
        <p className="ct-muted">{HOSPITAL.name} · {HOSPITAL.city}, {HOSPITAL.state}</p>
        <h1 className="ct-rule">{r.title}</h1>
        <section className="ct-pay ct-navy" aria-label="Pay">
          <span className="ct-label">Pay</span>
          <span className="ct-pay-value">{pay(r)}</span>
          <span className="ct-muted ct-small">Based on years of experience. Night and weekend differentials are confirmed at offer.</span>
        </section>
        <section className="ct-card ct-facts" aria-label="Role at a glance">
          <div><h2 className="ct-label">Shift</h2><p>{r.shift}</p></div>
          <div><h2 className="ct-label">Unit</h2><p>{r.unit}</p></div>
          <div><h2 className="ct-label">Nurse to patient ratio</h2><p>{r.ratio}</p></div>
          <div><h2 className="ct-label">Team on shift</h2><p>{r.team}</p></div>
        </section>
        <section className="ct-section">
          <h2>A shift on this unit</h2>
          {r.night.map((p) => <p key={p}>{p}</p>)}
        </section>
        <ShiftVideo slug={r.slug} title={`A shift as ${r.title}`} />
        <section className="ct-section">
          <h2>What it asks of your time</h2>
          <RoleTime slug={r.slug} />
        </section>
        <section className="ct-section">
          <h2>Who you&apos;d report to</h2>
          <p>{r.lead.boss}</p>
          <h3>How the team works</h3>
          <p>{r.lead.team}</p>
        </section>
        <section className="ct-section">
          <h2>What the interview looks like</h2>
          <ol className="ct-steps">{r.interview.map((s) => <li key={s}>{s}</li>)}</ol>
          <p><Link href={`/nurse/${r.slug}/prep`}>Get ready for this interview</Link></p>
        </section>
        <RoleSkills slug={r.slug} />
        <section className="ct-section">
          <h2>Before you apply</h2>
          <p className="ct-muted">You&apos;ll answer these first. Only the license question is required to apply.</p>
          <ul className="ct-fitlist">
            {r.fit.map((f) => (
              <li key={f.id}><span>{f.text}</span><span className={`ct-chip ${f.kind === "license" ? "ct-req" : "ct-tag"}`}>{f.kind === "license" ? "Required" : "Helps us match you"}</span></li>
            ))}
          </ul>
        </section>
        <div className="ct-applybar">
          <Link href={`/nurse/${r.slug}/apply`} className="ct-btn ct-btn-wide">Check if you fit · about 3 min</Link>
          <span className="ct-muted ct-small">No account. You&apos;ll hear back within 24 hours.</span>
        </div>
        <section className="ct-section">
          <h2>Other open roles</h2>
          <ul className="ct-inline">{others.map((o) => <li key={o.slug}><Link href={`/nurse/${o.slug}`}>{o.title}</Link></li>)}</ul>
        </section>
      </article>
    </NurseShell>
  );
}
