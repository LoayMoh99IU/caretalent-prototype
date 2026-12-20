import Link from "next/link";
import { HOSPITAL } from "@/lib/demo";

export function Mark({ size = 28 }: { size?: number }) {
  return (
    <span className="ct-mark" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round">
        <circle cx="8" cy="4.6" r="1.9" fill="#fff" stroke="none" />
        <path d="M3.5 8.5c1.6 1.2 3 1.6 4.5 1.6s2.9-.4 4.5-1.6M8 10.2v3.6" />
      </svg>
    </span>
  );
}

export function Logo() {
  return (
    <Link href="/" className="ct-logo" aria-label="CareTalent AI prototype home">
      <Mark />
      <span>
        CareTalent <span className="ct-ai">AI</span>
      </span>
    </Link>
  );
}

export function SampleBanner() {
  return (
    <div className="ct-sample" role="note">
      Prototype with sample data. The hospital, pay and numbers are invented, and nothing you type leaves this browser.
    </div>
  );
}

const NAV = [
  { href: "/recruiter", label: "Dashboard" },
  { href: "/recruiter/review", label: "Role pages" },
  { href: "/recruiter/applicants", label: "Applicants" },
  { href: "/recruiter/links", label: "Job board links" },
];

export function RecruiterShell({ active, children }: { active: string; children: React.ReactNode }) {
  return (
    <>
      <a className="ct-skip" href="#main">Skip to content</a>
      <SampleBanner />
      <header className="ct-top">
        <div className="ct-wrap ct-top-row">
          <Logo />
          <span className="ct-employer">{HOSPITAL.name}</span>
        </div>
        <nav className="ct-wrap ct-nav" aria-label="Recruiter">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="ct-nav-link" aria-current={active === n.href ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <main id="main" className="ct-wrap ct-main">{children}</main>
      <footer className="ct-wrap ct-foot">
        Recruiter view · <Link href="/nurse">See the nurse view</Link> · Prepared by Loay Mahmoud
      </footer>
    </>
  );
}

export function NurseShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="ct-skip" href="#main">Skip to content</a>
      <SampleBanner />
      <header className="ct-top">
        <div className="ct-wrap ct-top-row">
          <Link href="/nurse" className="ct-hospital">
            <span className="ct-hlogo" aria-hidden="true">MR</span>
            <span>{HOSPITAL.name} Careers</span>
          </Link>
        </div>
      </header>
      <main id="main" className="ct-wrap ct-main ct-narrow">{children}</main>
      <footer className="ct-wrap ct-foot ct-narrow">
        <span className="ct-powered"><Mark size={18} /> Powered by CareTalent AI</span>
        <span>
          <Link href="/recruiter">See the recruiter view</Link>
        </span>
      </footer>
    </>
  );
}
