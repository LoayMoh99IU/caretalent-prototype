import Link from "next/link";
import { PathArt } from "@/components/proto/Art";
import { Logo } from "@/components/proto/Shell";
import MyApplicationLink from "@/components/proto/MyApplicationLink";
import OpenRoles from "@/components/proto/OpenRoles";
import { NURSE_ONLY } from "@/lib/audience";

// On the nurse site the start page is the list of open roles; the page with both sides is for the team.
export default function Home() {
  return NURSE_ONLY ? <OpenRoles /> : <TeamHome />;
}

function TeamHome() {
  return (
    <>
      <header className="ct-top">
        <div className="ct-wrap ct-top-row"><Logo /><MyApplicationLink className="ct-nav-link" /></div>
      </header>
      <main id="main" className="ct-wrap ct-main">
        <div className="ct-heroart">
        <div className="ct-hero">
          <p className="ct-eyebrow">Clickable prototype · Dec 2026</p>
          <h1>Role pages that show nurses <span className="ct-accent">the real job</span>, and show hospitals what each job board brings.</h1>
          <p className="ct-lead">
            Pick a side to try it. What you do on one side shows up on the other, even on another device, so you can apply
            as a nurse and then find yourself in the recruiter&apos;s list.
          </p>
        </div>
        <PathArt />
        </div>
        <div className="ct-cards">
          <Link href="/nurse/icu-night-rn" className="ct-card ct-entry">
            <span className="ct-eyebrow">For nurses</span>
            <h2>Read an ICU Night RN role page and apply</h2>
            <p>Pay, shift, ratios and a real night on the unit, then a 3-minute apply with no account.</p>
            <span className="ct-go">Open the role page →</span>
          </Link>
          <Link href="/recruiter" className="ct-card ct-entry">
            <span className="ct-eyebrow">For hospital recruiters</span>
            <h2>Review a page, work applicants and see results</h2>
            <p>Approve the AI draft, change applicant statuses, and see qualified applicants per role by job board.</p>
            <span className="ct-go">Open the recruiter view →</span>
          </Link>
        </div>
        <section className="ct-card ct-ask ct-navy" aria-labelledby="ask">
          <h2 id="ask">On a customer call, ask them to rank</h2>
          <ol>
            <li>Reviewing an AI-drafted role page before it goes live</li>
            <li>The nurse&apos;s phone view of the role page</li>
            <li>Qualified applicants per role, by job board</li>
          </ol>
          <p className="ct-muted">Which would they want first, and what would stop them using it?</p>
        </section>
        <p className="ct-muted ct-small">
          The earlier prototype (programmatic ads, A/B tests, ad-spend ROI) is still at <Link href="/v1">/v1</Link>.
        </p>
      </main>
      <div className="ct-footband" />
    </>
  );
}
