import Link from "next/link";
import { notFound } from "next/navigation";
import BackToApplication from "@/components/proto/BackToApplication";
import { NurseShell } from "@/components/proto/Shell";
import { SENT_PAGES } from "@/lib/nurse";

export function generateStaticParams() {
  return SENT_PAGES.map((g) => ({ id: g.id }));
}

// A short guide a recruiter can send one applicant before the interview.
export default function SentGuidePage({ params }: { params: { id: string } }) {
  const g = SENT_PAGES.find((x) => x.id === params.id);
  if (!g) notFound();
  return (
    <NurseShell>
      <article className="ct-role">
        <div className="ct-headblock">
          <p className="ct-muted"><BackToApplication /></p>
          <p><span className="ct-chip ct-flag">Sample guide</span></p>
          <h1>{g.title}</h1>
          <p className="ct-lead">{g.lead}</p>
        </div>
        {g.parts.map((p) => (
          <section key={p.title} className="ct-section">
            <h2>{p.title}</h2>
            <ul className="ct-bullets">{p.items.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
        ))}
        <p className="ct-small ct-muted">General tips, not clinical training. The hospital&apos;s own policies come first.</p>
        <p><Link href="/nurse/toolkit">More short guides in the career toolkit</Link></p>
      </article>
    </NurseShell>
  );
}
