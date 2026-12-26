/** @type {import('next').NextConfig} */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

// NEXT_PUBLIC_AUDIENCE=nurse builds the site nurses get: files named page.team.tsx
// (the recruiter view and the earlier prototype) aren't pages there, so they don't exist
// in that build at all. Unset builds everything, for the team.
const nurseOnly = process.env.NEXT_PUBLIC_AUDIENCE === "nurse";

const nextConfig = {
  // Static export so the app can be hosted on GitHub Pages (or any static host).
  // All data comes from Supabase in the browser.
  output: "export",
  basePath,
  pageExtensions: nurseOnly ? ["tsx", "ts"] : ["team.tsx", "tsx", "ts"],
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;
