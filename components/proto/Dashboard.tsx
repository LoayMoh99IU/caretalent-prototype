"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BOARDS, Board, MONTH, ROLES, load } from "@/lib/demo";
import { Count, dashboardCounts } from "@/lib/protoDb";

const ROWS: Board[] = [...BOARDS, "Unknown source"];

export default function Dashboard() {
  const [counts, setCounts] = useState<Count[]>([]);
  const [mineSource, setMineSource] = useState<Board | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    setMineSource(load().mineSource);
    dashboardCounts().then(setCounts).catch(() => setError(true));
  }, []);

  return (
    <>
      <div className="ct-head">
        <h1><span className="ct-accent">Qualified applicants</span> per role, this month</h1>
        <p className="ct-lead">Each row is one job board. &ldquo;Qualified&rdquo; means your team marked the applicant qualified, interviewed or hired them. Applicants we can&apos;t trace stay under Unknown source; we never guess.</p>
      </div>
      <div className="ct-stack">
        {ROLES.map((r) => {
          const data = MONTH[r.slug];
          const rows = ROWS.map((b) => {
            const [v, a, q] = data[b];
            const c = counts.find((x) => x.role === r.slug && x.source === b);
            return { b, v, a: a + (c?.applicants ?? 0), q: q + (c?.qualified ?? 0) };
          }).filter((x) => x.b !== "Unknown source" || x.v + x.a > 0);
          const tot = rows.reduce((s, x) => ({ v: s.v + x.v, a: s.a + x.a, q: s.q + x.q }), { v: 0, a: 0, q: 0 });
          const vsBase = tot.q / r.baseline;
          return (
            <section key={r.slug} className="ct-card" aria-labelledby={`h-${r.slug}`}>
              <div className="ct-card-head">
                <h2 id={`h-${r.slug}`}>{r.title}</h2>
                <span className={`ct-chip ${vsBase >= 2 ? "ct-ok" : "ct-flag"}`}>{tot.q} qualified · {vsBase.toFixed(1)}× your usual {r.baseline}</span>
              </div>
              <div className="ct-tablewrap">
                <table className="ct-table">
                  <thead><tr><th scope="col">Source</th><th scope="col">Page visits</th><th scope="col">Applicants</th><th scope="col">Qualified</th><th scope="col">Visit to apply</th></tr></thead>
                  <tbody>
                    {rows.map((x) => (
                      <tr key={x.b} className={x.b === "Unknown source" ? "ct-unknown" : ""}>
                        <th scope="row">{x.b}</th>
                        <td>{x.v}</td><td>{x.a}</td><td>{x.q}</td>
                        <td>{x.v ? ((x.a / x.v) * 100).toFixed(1) + "%" : "–"}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr><th scope="row">Total</th><td>{tot.v}</td><td>{tot.a}</td><td>{tot.q}</td><td>{tot.v ? ((tot.a / tot.v) * 100).toFixed(1) + "%" : "–"}</td></tr></tfoot>
                </table>
              </div>
            </section>
          );
        })}
      </div>
      <p className="ct-small ct-muted">
        &ldquo;Your usual&rdquo; is the hospital&apos;s own monthly count before CareTalent. The pilot target is 2×. Spend per board can be added to show cost per qualified applicant; it&apos;s optional. Applications sent from the nurse view are added to the sample month{mineSource ? <>, and yours is counted under {mineSource}</> : null}. {error ? <>We couldn&apos;t load the latest applications, so only the sample month shows. </> : null}
        <Link href="/recruiter/applicants">See applicants</Link>
      </p>
    </>
  );
}
