import Link from "next/link";
import { NurseShell } from "@/components/proto/Shell";
import { Tile } from "@/components/proto/Art";
import { HOSPITAL } from "@/lib/demo";
import { PATHS } from "@/lib/nurse";

export default function Jobs() {
  return (
    <NurseShell>
      <div className="ct-headblock">
        <p className="ct-muted"><Link href="/nurse">← Open roles</Link></p>
        <p><span className="ct-chip ct-tag">Sample jobs</span></p>
        <h1>Other jobs <span className="ct-accent">nurses do here</span></h1>
        <p className="ct-lead">You know what a shift at the bedside is like. Here&apos;s a typical day in {PATHS.length} other jobs at {HOSPITAL.name}, and how each one feels next to it.</p>
      </div>
      <ul className="ct-list">
        {PATHS.map((p) => (
          <li key={p.id}>
            <Link href={`/nurse/jobs/${p.id}`} className="ct-card ct-role-link">
              <Tile icon="sun" />
              <span className="ct-role-text">
                <span className="ct-role-title">{p.title}</span>
                <span className="ct-muted">{p.what} {p.schedule}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p>Want to know which ones use what you&apos;re good at? <Link href="/nurse/match">Start from your skills</Link></p>
      <p className="ct-small ct-muted">These are examples in this prototype, so you can&apos;t apply to them yet.</p>
    </NurseShell>
  );
}
