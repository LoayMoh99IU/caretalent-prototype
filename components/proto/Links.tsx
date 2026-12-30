"use client";

import { useEffect, useState } from "react";
import { BOARDS, BOARD_CODE, ROLES } from "@/lib/demo";

// Board links go to the nurse site, which is published apart from the team's copy (scripts/build-site.sh).
const NURSE_SITE = process.env.NEXT_PUBLIC_NURSE_SITE ?? process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function Links() {
  const [copied, setCopied] = useState("");
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  async function copy(url: string) {
    try { await navigator.clipboard.writeText(url); setCopied(url); } catch { setCopied(""); }
  }
  return (
    <>
      <div className="ct-head">
        <h1 className="ct-rule">A link for each job board</h1>
        <p className="ct-lead">Paste each link into that board&apos;s posting. Every visit and application is credited to the board it came from, so the dashboard can show what each one brings. You keep your own job board accounts.</p>
      </div>
      <div className="ct-stack">
        {ROLES.map((r) => (
          <section className="ct-card" key={r.slug} aria-labelledby={`l-${r.slug}`}>
            <h2 id={`l-${r.slug}`}>{r.title}</h2>
            <ul className="ct-links">
              {BOARDS.map((b) => {
                const path = `${NURSE_SITE}/nurse/${r.slug}?src=${BOARD_CODE[b]}`;
                const url = origin + path;
                return (
                  <li key={b}>
                    <span className="ct-board">{b}</span>
                    <code className="ct-code">{url}</code>
                    <a className="ct-btn ct-ghost ct-small" href={path} aria-label={`Open the ${b} link for ${r.title}`}>Open</a>
                    <button type="button" className="ct-btn ct-ghost ct-small" onClick={() => copy(url)} aria-label={`Copy the ${b} link for ${r.title}`}>{copied === url ? "Copied" : "Copy"}</button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <p className="ct-small ct-muted" aria-live="polite">{copied ? "Link copied. Anyone who applies through it is credited to that board." : "Open a link to try it: the application you send through it is counted under that board on the dashboard. The real product would use CareTalent's own job domain."}</p>
    </>
  );
}
