// The nurse site is built with NEXT_PUBLIC_AUDIENCE=nurse and has no recruiter pages (next.config.mjs).
export const NURSE_ONLY = process.env.NEXT_PUBLIC_AUDIENCE === "nurse";
