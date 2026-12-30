"use client";

import { useEffect, useState } from "react";
import { PAY_NOTE, load, roleBySlug, rolePayNote, roleTime } from "@/lib/demo";

// "What it asks of your time" on the role page: start times, time off, holidays, floating, on call and travel.
export default function RoleTime({ slug }: { slug: string }) {
  const r = roleBySlug(slug);
  const [time, setTime] = useState(r.time);
  useEffect(() => setTime(roleTime(r, load())), [r]);
  return (
    <div className="ct-card ct-facts">
      {time.map((t) => <div key={t.id}><h3 className="ct-label">{t.label}</h3><p>{t.text}</p></div>)}
    </div>
  );
}

// Under the pay range: the night differential and bonus, once a recruiter has confirmed them.
export function PayNote({ slug }: { slug: string }) {
  const [note, setNote] = useState(PAY_NOTE);
  useEffect(() => setNote(rolePayNote(roleBySlug(slug), load())), [slug]);
  return <>{note}</>;
}
