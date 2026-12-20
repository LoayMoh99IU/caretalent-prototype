"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { APPLICANTS, Applicant, NEXT, STATUS_LABEL, Status, Store, load, roleBySlug, save } from "@/lib/demo";

export default function Applicants() {
  const [store, setStore] = useState<Store | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => setStore(load()), []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  if (!store) return <p className="ct-muted">Loading…</p>;

  const list: Applicant[] = [...(store.mine ? [store.mine] : []), ...APPLICANTS];
  const statusOf = (a: Applicant) => store.statuses[a.id] ?? a.status;

  function setStatus(a: Applicant, to: Status) {
    const from = statusOf(a);
    const next = save({ statuses: { ...store!.statuses, [a.id]: to } });
    setStore(next);
    if (timer.current) clearTimeout(timer.current);
    const first = a.name.split(" ")[0];
    setToast({
      text: to === "rejected" ? `Marked not moving forward. Email to ${first} goes out in 10 seconds.` : `Status set to ${STATUS_LABEL[to]}. Email sent to ${first}.`,
      undo: to === "rejected" ? () => { setStore(save({ statuses: { ...next.statuses, [a.id]: from } })); setToast({ text: "Undone. No email was sent." }); } : undefined,
    });
    timer.current = setTimeout(() => setToast(null), 10000);
  }

  return (
    <>
      <div className="ct-head">
        <h1>Applicants</h1>
        <p className="ct-lead">Every status change emails the applicant, so nobody is left wondering. Fit flags are only prompts for your team; nothing is scored by AI.</p>
      </div>
      <div className="ct-tablewrap ct-card">
        <table className="ct-table ct-left">
          <thead><tr><th scope="col">Applicant</th><th scope="col">Role</th><th scope="col">Source</th><th scope="col">Fit</th><th scope="col">Status</th><th scope="col">Change status</th></tr></thead>
          <tbody>
            {list.map((a) => {
              const s = statusOf(a);
              return (
                <tr key={a.id} className={a.mine ? "ct-mine" : ""}>
                  <th scope="row">{a.name}{a.mine ? <span className="ct-chip ct-ok ct-ml">You, from the nurse view</span> : null}<div className="ct-small ct-muted">{a.days === 0 ? "Updated today" : `${a.days} day${a.days === 1 ? "" : "s"} since update`}</div></th>
                  <td>{roleBySlug(a.role).title}</td>
                  <td>{a.source}</td>
                  <td>{a.fit === "passed" ? <span className="ct-chip ct-ok">Passed</span> : <span className="ct-chip ct-flag" title={a.flags.join(", ")}>Flagged: {a.flags.join(", ")}</span>}</td>
                  <td>{STATUS_LABEL[s]}</td>
                  <td>
                    <div className="ct-row">
                      {NEXT[s].length === 0 ? <span className="ct-muted">Done</span> : NEXT[s].map((to) => (
                        <button key={to} type="button" className={`ct-btn ct-small ${to === "rejected" ? "ct-ghost" : ""}`} onClick={() => setStatus(a, to)}>{to === "rejected" ? "Not moving forward" : STATUS_LABEL[to]}</button>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!store.mine && <p className="ct-small ct-muted">Tip: <Link href="/nurse/icu-night-rn">apply as a nurse</Link> and you&apos;ll appear at the top of this list.</p>}
      <div className="ct-toast" role="status" aria-live="polite">
        {toast ? <><span>{toast.text}</span>{toast.undo ? <button type="button" className="ct-link" onClick={toast.undo}>Undo</button> : null}</> : null}
      </div>
    </>
  );
}
