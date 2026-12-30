"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Applicant, NEXT, STATUS_LABEL, SentGuide, Status, load, roleBySlug, sendGuide } from "@/lib/demo";
import { SENDABLE, sendable } from "@/lib/nurse";
import { listApplicants, setStatus as saveStatus } from "@/lib/protoDb";

export default function Applicants() {
  const [list, setList] = useState<Applicant[] | null>(null);
  const [error, setError] = useState("");
  const [guides, setGuides] = useState<Record<string, SentGuide>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pending = useRef<{ id: string } | null>(null); // a "not moving forward" still inside its undo window
  const refresh = useCallback(async () => {
    try {
      const rows = await listApplicants(load().mineId);
      const held = pending.current?.id;
      setList(held ? rows.map((x) => (x.id === held ? { ...x, status: "rejected" } : x)) : rows);
      setGuides(load().guides);
      setError("");
    }
    catch { setError("We couldn't load applicants just now. Refresh to try again."); }
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    // Leaving the page sends a held "not moving forward" at once rather than dropping it.
    const flush = () => { const p = pending.current; if (p) { pending.current = null; saveStatus(p.id, "rejected").catch(() => {}); } };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pagehide", flush);
      if (timer.current) clearTimeout(timer.current);
      flush();
    };
  }, [refresh]);

  if (!list) return <p className="ct-muted" role={error ? "alert" : undefined}>{error || "Loading…"}</p>;
  const hasMine = list.some((a) => a.mine);

  function send(a: Applicant, id: string) {
    setGuides(sendGuide(a.id, id ? { guide: id, read: false } : null).guides);
    if (pending.current) return; // someone's undo is still showing, and the row itself shows the guide
    if (timer.current) clearTimeout(timer.current);
    const first = a.name.split(" ")[0];
    setToast({ text: id ? `"${sendable(id)?.label}" sent to ${first}.` : `Guide taken back from ${first}'s page.` });
    timer.current = setTimeout(() => setToast(null), 10000);
  }

  async function commitRejection() {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    try { await saveStatus(p.id, "rejected"); } catch { setToast({ text: "That change didn't save. Refresh and try again." }); }
    await refresh();
  }

  async function setStatus(a: Applicant, to: Status) {
    if (timer.current) clearTimeout(timer.current);
    await commitRejection(); // an earlier "not moving forward" goes out before the next change
    const first = a.name.split(" ")[0];
    if (to === "rejected") {
      // Held for 10 seconds so it can be undone before the applicant hears anything.
      pending.current = { id: a.id };
      setList((l) => l && l.map((x) => (x.id === a.id ? { ...x, status: "rejected" } : x)));
      setToast({
        text: `Marked not moving forward. Email to ${first} goes out in 10 seconds.`,
        undo: () => {
          if (timer.current) clearTimeout(timer.current);
          pending.current = null;
          refresh();
          setToast({ text: "Undone. No email was sent." });
        },
      });
      timer.current = setTimeout(() => { commitRejection(); setToast(null); }, 10000);
      return;
    }
    setBusy(a.id);
    try {
      await saveStatus(a.id, to);
      await refresh();
    } catch {
      setBusy(null);
      setToast({ text: "That change didn't save. Refresh and try again." });
      return;
    }
    setBusy(null);
    setToast({ text: `Status set to ${STATUS_LABEL[to]}. Email sent to ${first}.` });
    timer.current = setTimeout(() => setToast(null), 10000);
  }

  return (
    <>
      <div className="ct-head">
        <h1 className="ct-rule">Applicants</h1>
        <p className="ct-lead">Every status change emails the applicant, so nobody is left wondering. Fit flags are only prompts for your team; nothing is scored by AI.</p>
      </div>
      {error && <p className="ct-small ct-muted" role="alert">{error}</p>}
      <div className="ct-tablewrap ct-card">
        <table className="ct-table ct-left">
          <thead><tr><th scope="col">Applicant</th><th scope="col">Role</th><th scope="col">Source</th><th scope="col">Fit</th><th scope="col">Status</th><th scope="col">Change status</th><th scope="col">Prep guide</th></tr></thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.id} className={a.mine ? "ct-mine" : ""}>
                <th scope="row">{a.name}{a.mine ? <><span className="ct-chip ct-ok ct-ml">You, from the nurse view</span> <Link href="/nurse/status" className="ct-small">See what the nurse sees</Link></> : null}<div className="ct-small ct-muted">{a.days === 0 ? "Updated today" : `${a.days} day${a.days === 1 ? "" : "s"} since update`}</div></th>
                <td>{roleBySlug(a.role).title}</td>
                <td>{a.source}</td>
                <td>{a.fit === "passed" ? <span className="ct-chip ct-ok">Passed</span> : <span className="ct-chip ct-flag" title={a.flags.join(", ")}>Flagged: {a.flags.join(", ")}</span>}</td>
                <td>{STATUS_LABEL[a.status]}</td>
                <td>
                  <div className="ct-row">
                    {NEXT[a.status].length === 0 ? <span className="ct-muted">Done</span> : NEXT[a.status].map((to) => (
                      <button key={to} type="button" disabled={busy === a.id} className={`ct-btn ct-small ${to === "rejected" ? "ct-ghost" : ""}`} onClick={() => setStatus(a, to)}>{to === "rejected" ? "Not moving forward" : STATUS_LABEL[to]}</button>
                    ))}
                  </div>
                </td>
                <td>
                  <label className="ct-field"><span className="ct-sr">Prep guide for {a.name}</span>
                    <select value={guides[a.id]?.guide ?? ""} disabled={NEXT[a.status].length === 0} onChange={(e) => send(a, e.target.value)}>
                      <option value="">None</option>
                      {SENDABLE.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
                    </select>
                  </label>
                  {guides[a.id] && <span className="ct-small ct-muted">{guides[a.id].read ? "Read" : "Not read yet"}{guides[a.id].sample ? " · sample pick" : ""}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="ct-small ct-muted">A prep guide is a short read you can send one applicant before the interview, such as a new graduate. Strong candidates may not need one. In this prototype it reaches the nurse&apos;s page in this browser only.</p>
      {!hasMine && <p className="ct-small ct-muted">Tip: <Link href="/nurse/icu-night-rn">apply as a nurse</Link> and you&apos;ll appear at the top of this list.</p>}
      <div className="ct-toast" role="status" aria-live="polite">
        {toast ? <><span>{toast.text}</span>{toast.undo ? <button type="button" className="ct-link" onClick={toast.undo}>Undo</button> : null}</> : null}
      </div>
    </>
  );
}
