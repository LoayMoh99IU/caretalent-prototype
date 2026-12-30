"use client";

import { useEffect, useState } from "react";
import { load, roleBySlug, roleTime } from "@/lib/demo";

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
