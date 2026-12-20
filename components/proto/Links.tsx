"use client";

import { useState } from "react";
import { BOARDS, ROLES } from "@/lib/demo";

const code = (role: string, board: string) =>
  (role.split("-").map((w) => w[0]).join("") + "-" + board.toLowerCase().replace(/[^a-z]/g, "").slice(0, 4)).toUpperCase();

export default function Links() {
  const [copied, setCopied] = useState("");
  async function copy(url: string) {
    try { await navigator.clipboard.writeText(url); setCopied(url); } catch { setCopied(""); }
  }
  return (
    <>
      <div className="ct-head">
        <h1>A link for each job board</h1>
        <p className="ct-lead">Paste each link into that board&apos;s posting. Every visit and application is credited to the board it came from, so the dashboard can show what each one brings. You keep your own job board accounts.</p>
      </div>
      <div className="ct-stack">
        {ROLES.map((r) => (
          <section className="ct-card" key={r.slug} aria-labelledby={`l-${r.slug}`}>
            <h2 id={`l-${r.slug}`}>{r.title}</h2>
            <ul className="ct-links">
              {BOARDS.map((b) => {
                const url = `https://jobs.caretalentai.com/t/${code(r.slug, b)}`;
                return (
                  <li key={b}>
                    <span className="ct-board">{b}</span>
                    <code className="ct-code">{url}</code>
                    <button type="button" className="ct-btn ct-ghost ct-small" onClick={() => copy(url)} aria-label={`Copy the ${b} link for ${r.title}`}>{copied === url ? "Copied" : "Copy"}</button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <p className="ct-small ct-muted" aria-live="polite">{copied ? "Link copied. In the prototype these addresses don't open anything yet." : "In the prototype these addresses don't open anything yet; the address shown is a placeholder until the domain is agreed."}</p>
    </>
  );
}
