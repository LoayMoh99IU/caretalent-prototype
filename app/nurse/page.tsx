import Link from "next/link";
import { NurseShell } from "@/components/proto/Shell";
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
    </NurseShell>
  );
}
