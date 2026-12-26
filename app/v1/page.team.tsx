"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdsView from "@/components/AdsView";
import DashboardView from "@/components/DashboardView";
import AbTestView from "@/components/AbTestView";
import RoiView from "@/components/RoiView";
import CandidateView from "@/components/CandidateView";
import Tooltip from "@/components/Tooltip";
import { LogoImage } from "@/components/proto/Shell";
import { useCareTalentData } from "@/lib/useData";

const VIEWS = [
  { id: "ads", label: "More applicants" },
  { id: "apply", label: "Candidate quick apply" },
  { id: "abtest", label: "Ad A/B test" },
  { id: "dashboard", label: "Hiring dashboard" },
  { id: "roi", label: "Ad spend ROI" },
] as const;
type ViewId = (typeof VIEWS)[number]["id"];

export default function Home() {
  const data = useCareTalentData();
  const [view, setView] = useState<ViewId>("ads");

  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1);
      setView((VIEWS.find((v) => v.id === h)?.id ?? "ads") as ViewId);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="top-row">
            <Link href="/" prefetch={false} className="brand" aria-label="Back to the current CareTalent AI prototype" style={{ color: "inherit", textDecoration: "none" }}>
              <LogoImage alt="" />
            </Link>
            <div className="employer">
              For employers · <b>Riverside Health System</b> <span className="pill">Sample data</span>{" "}
              <span className={`pill ${data.live ? "live" : ""}`}>{data.live ? "Live" : data.loading ? "Connecting…" : "Saved"}</span>
            </div>
          </div>
          <nav className="tabs" role="tablist" aria-label="Sections">
            {VIEWS.map((v) => (
              <button key={v.id} className="tab" role="tab" aria-selected={view === v.id}
                onClick={() => { window.location.hash = v.id; }}>{v.label}{v.id === "roi" ? <span className="later">later</span> : null}</button>
            ))}
          </nav>
        </div>
      </header>

      <main id="main" className="wrap">
        {data.error ? <div className="banner">{data.error}</div> : null}
        {data.loading ? <p className="skeleton">Loading…</p> : (
          <>
            {view === "ads" && <AdsView boards={data.boards} roles={data.roles} jobs={data.jobs} totals={data.totals} activity={data.activity} refresh={data.refresh} />}
            {view === "apply" && <CandidateView boards={data.boards} roles={data.roles} jobs={data.jobs} refresh={data.refresh} />}
            {view === "dashboard" && <DashboardView boards={data.boards} roles={data.roles} monthly={data.monthly} />}
            {view === "abtest" && <AbTestView ab={data.ab} />}
            {view === "roi" && <RoiView boards={data.boards} monthly={data.monthly} />}
          </>
        )}
      </main>

      <footer className="wrap">Earlier prototype (Nov 2026, programmatic ads). Sample data. Channel results are simulated; in the product they come from the programmatic partner (such as Joveo) and the employer&apos;s applicant tracking system. Prepared by Loay Mahmoud.{" "}
        <Link href="/" prefetch={false}>Current prototype</Link> · <Link href="/nurse">Nurse view</Link> · <Link href="/recruiter">Recruiter view</Link>
      </footer>
      <Tooltip />
    </>
  );
}
