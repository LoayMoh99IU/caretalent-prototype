"use client";

import { useEffect, useState } from "react";
import { load } from "@/lib/demo";
import { Scene, VIDEOS } from "@/lib/nurse";

const ICONS: Record<Scene["icon"], string> = { // 24x24 line drawings
  talk: "M4 5h11v8H8l-4 3zM15 9h5v9l-3-2h-6v-3",
  walk: "M6 4h12v16H6zM9 8h6M9 12h6M9 16h3",
  care: "M3 12h4l2-5 4 10 2-5h6",
  bed: "M3 6v13M3 15h18v4M21 15v-3a3 3 0 0 0-3-3H9v6M6 11.5a1.5 1.5 0 1 0 0-.01",
  break: "M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 9h2a2 2 0 0 1 0 5h-2M8 3v2M12 3v2",
  sun: "M3 18h18M7 18a5 5 0 0 1 10 0M12 6v3M5 10l2 2M19 10l-2 2",
};
const SECONDS = 6; // a scene in the sample

// A stand-in for the day-in-the-life video: there's no footage, so it plays a storyboard of the shift.
export function Storyboard({ slug, title }: { slug: string; title: string }) {
  const scenes = VIDEOS[slug];
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => { if (i + 1 < scenes.length) setI(i + 1); else setPlaying(false); }, SECONDS * 1000);
    return () => clearTimeout(t);
  }, [playing, i, scenes.length]);
  const s = scenes[i];
  return (
    <div className="ct-stack">
      <div className="ct-screen" role="group" aria-label={`${title}, sample video`}>
        <svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[s.icon]} /></svg>
        <div aria-live={playing ? "off" : "polite"}>
          <p className="ct-screen-time">{s.time}</p>
          <p className="ct-strong">{s.title}</p>
          <p>{s.text}</p>
        </div>
      </div>
      <div className="ct-row">
        <button type="button" className="ct-btn ct-ghost" onClick={() => { if (!playing && i === scenes.length - 1) setI(0); setPlaying(!playing); }}>{playing ? "Pause" : i === scenes.length - 1 ? "Play again" : "Play"}</button>
        <span className="ct-small ct-muted">Scene {i + 1} of {scenes.length}</span>
      </div>
      <ol className="ct-scenes" aria-label="Scenes">
        {scenes.map((x, n) => <li key={x.title}><button type="button" aria-current={n === i ? "true" : undefined} onClick={() => { setPlaying(false); setI(n); }}><b>{x.time}</b> {x.title}</button></li>)}
      </ol>
    </div>
  );
}

// On the role page: shown when the hospital added a video to this role.
export default function ShiftVideo({ slug, title }: { slug: string; title: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(load().videos.includes(slug)), [slug]);
  if (!on) return null;
  return (
    <section className="ct-section">
      <p><span className="ct-chip ct-flag">Sample, no real footage yet</span></p>
      <h2>Watch a shift in 3 minutes</h2>
      <p className="ct-muted">The real video would be filmed on this unit. Until then, these are the scenes it would show.</p>
      <Storyboard slug={slug} title={title} />
    </section>
  );
}
