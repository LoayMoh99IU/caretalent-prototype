import Link from "next/link";
import { Logo } from "@/components/proto/Shell";
import { NURSE_ONLY } from "@/lib/audience";

export default function NotFound() {
  return (
    <>
      <header className="ct-top">
        <div className="ct-wrap ct-top-row"><Logo /></div>
      </header>
      <main id="main" className="ct-wrap ct-main">
        <div className="ct-empty">
          <h1>We couldn&apos;t find that page</h1>
          <p className="ct-muted">The address may be mistyped, or the page has moved.</p>
          <div className="ct-row">
            {NURSE_ONLY ? (
              <Link className="ct-btn" href="/nurse">See open nursing roles</Link>
            ) : (
              <>
                <Link className="ct-btn" href="/" prefetch={false}>Go to the start</Link>
                <Link className="ct-btn ct-ghost" href="/nurse">See open nursing roles</Link>
                <Link className="ct-btn ct-ghost" href="/recruiter">Open the recruiter view</Link>
              </>
            )}
          </div>
        </div>
      </main>
      <div className="ct-footband" />
    </>
  );
}
