"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Profile, ROLE_MATCH, SKILLS, guideFor, loadNurse, matchRole } from "@/lib/nurse";

// "Skills this unit uses" on the role page. Once the nurse has done the skills steps, it marks the ones they have.
export default function RoleSkills({ slug }: { slug: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => setProfile(loadNurse().profile), []);
  const m = profile ? matchRole(slug, profile) : null;
  return (
    <section className="ct-section">
      <h2>Skills this unit uses</h2>
      <p className="ct-muted">{m ? `You have ${m.have.length} of ${ROLE_MATCH[slug].skills.length}. ` : ""}You don&apos;t need all of them to apply. Links open a 3-minute guide.</p>
      <ul className="ct-skilllist">
        {ROLE_MATCH[slug].skills.map((s) => (
          <li key={s} className={m?.have.includes(s) ? "ct-hasit" : undefined}>
            {guideFor(s) && !m?.have.includes(s) ? <Link href={`/nurse/toolkit/${s}`}>{SKILLS[s]}</Link> : SKILLS[s]}
            {m?.have.includes(s) && <span className="ct-sr"> (you have this)</span>}
          </li>
        ))}
      </ul>
      <p><Link href="/nurse/match">{m ? "See your other matches" : "Find roles from your skills"}</Link></p>
    </section>
  );
}
