import Link from "next/link";
import { HOSPITAL } from "@/lib/demo";
import MyApplicationLink from "./MyApplicationLink";

// The horizontal logo from the brand guidelines. Keep it 120 px wide or more, never recolored or redrawn.
export function LogoImage({ width = 144, alt = "CareTalent AI" }: { width?: number; alt?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="ct-logo-img" src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/caretalent-logo.png`} width={width} height={Math.round((width * 128) / 560)} alt={alt} />;
}

export function Logo() {
  return (
    <Link href="/" prefetch={false} className="ct-logo" aria-label="CareTalent AI prototype home">
      <LogoImage alt="" />
    </Link>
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
      <footer className="ct-footband"><div className="ct-wrap ct-foot">
        <span>Recruiter view · <Link href="/nurse">See the nurse view</Link>
        <MyApplicationLink before=" · " label="Your test application, as the nurse sees it" /> · Prepared by Loay Mahmoud</span>
      </div></footer>
    </>
  );
}

// Nurses only ever see their own side: nothing here links to the recruiter view or the start page.
export function NurseShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="ct-top">
        <div className="ct-wrap ct-top-row">
          <Link href="/nurse" className="ct-hospital">
            <span className="ct-hlogo" aria-hidden="true">MR</span>
            <span>{HOSPITAL.name} Careers</span>
          </Link>
          <MyApplicationLink className="ct-nav-link" />
        </div>
      </header>
      <main id="main" className="ct-wrap ct-main ct-narrow">{children}</main>
      <footer className="ct-footband"><div className="ct-wrap ct-foot ct-narrow">
        <span className="ct-powered">Powered by <LogoImage /></span>
        <MyApplicationLink label="Your application status" />
      </div></footer>
    </>
  );
}
