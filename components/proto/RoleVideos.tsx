"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ROLES, load, save } from "@/lib/demo";
import { Storyboard } from "./ShiftVideo";

// Recruiter side: add a 3-minute day-in-the-life video to a role page, or take it off.
export default function RoleVideos() {
  const [videos, setVideos] = useState<string[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  useEffect(() => {
    const read = () => setVideos(load().videos);
    read(); window.addEventListener("ct-reset", read);
    return () => window.removeEventListener("ct-reset", read);
  }, []);
  function toggle(slug: string, title: string) {
    const now = load().videos, on = now.includes(slug);
    setVideos(save({ videos: on ? now.filter((x) => x !== slug) : [...now, slug] }).videos);
    setSaid(on ? `Video taken off the ${title} page.` : `Video added to the ${title} page.`);
  }
  return (
    <section className="ct-card ct-section" aria-labelledby="videos">
      <h2 id="videos">Day-in-the-life videos</h2>
      <p className="ct-muted">Three minutes on what a shift is really like, so nobody is surprised in the interview. The scenes are also your list of what to film.</p>
      <p><span className="ct-chip ct-flag">Samples, no real footage yet</span></p>
      <ul className="ct-list">
        {ROLES.map((r) => {
          const on = videos?.includes(r.slug);
          return (
            <li key={r.slug} className="ct-videorow">
              <span><b>{r.title}</b> <span className="ct-muted">{on ? "On the role page" : "No video"}</span></span>
              <div className="ct-row">
                <button type="button" className={`ct-btn ct-small ${on ? "ct-ghost" : ""}`} disabled={!videos} onClick={() => toggle(r.slug, r.title)}>{on ? "Take off" : "Add sample video"}<span className="ct-sr">: {r.title}</span></button>
                <button type="button" className="ct-link" aria-expanded={open === r.slug} onClick={() => setOpen(open === r.slug ? null : r.slug)}>{open === r.slug ? "Hide scenes" : "See scenes"}<span className="ct-sr">: {r.title}</span></button>
                {on && <Link href={`/nurse/${r.slug}`} className="ct-small">View as a nurse<span className="ct-sr">: {r.title}</span></Link>}
              </div>
              {open === r.slug && <div className="ct-videoopen"><Storyboard slug={r.slug} title={r.title} /></div>}
            </li>
          );
        })}
      </ul>
      <p className="ct-small ct-muted" role="status">{said || "In this prototype, the change shows on the nurse page in this browser only."}</p>
    </section>
  );
}
