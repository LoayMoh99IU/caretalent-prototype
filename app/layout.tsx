import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./proto.css";
import { NURSE_ONLY } from "@/lib/audience";

export const metadata: Metadata = NURSE_ONLY
  ? {
      title: "Nursing roles that show the real job",
      description: "Prototype with sample data: see the pay, the shift, the team and the interview steps before you apply.",
    }
  : {
      title: "CareTalent AI prototype: role pages for nurse hiring",
      description: "Clickable prototype with sample data: role pages that show nurses the real job, and qualified applicants per role by job board.",
      robots: { index: false, follow: false }, // the team's copy
    };

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap" />
      </head>
      <body>
        {/* In the layout, not in each page: Next.js focuses the first element of a page after an in-app
            tap, which made this link pop up without anyone pressing Tab. */}
        <a className="ct-skip" href="#main">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
