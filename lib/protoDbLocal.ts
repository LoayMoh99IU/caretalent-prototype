// Stand-in for the Supabase functions in 0006_role_pages_prototype.sql, used only
// when the site is built with NEXT_PUBLIC_PROTO_DB=local (loop tests, offline demos).
// It keeps the same rules: allowed status moves, a 30-second undo window after
// "not moving forward" (as in the SQL; the screen itself holds a rejection for 10 s
// before saving it), contact details never returned, and sample reset.
import type { Board, Status } from "./demo";

type Row = {
  id: string; name: string; email: string; role: string; source: Board; fit: "passed" | "flagged";
  flags: string[]; status: Status; is_sample: boolean; created_at: string; updated_at: string;
  seed_status?: Status; seed_days?: number; last_move?: number;
};
type DB = { apps: Row[]; reviews: { id: string; role: string; items: unknown; note: string | null }[] };

const KEY = "ct-proto-localdb-v1";
const ROLES = ["icu-night-rn", "ed-rn", "med-surg-night-rn"];
const SOURCES = ["Indeed", "LinkedIn", "PracticeLink", "Careers site", "Unknown source"];
const ago = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2));

function seed(): DB {
  const s = (name: string, role: string, source: Board, fit: "passed" | "flagged", flags: string[], status: Status, days: number): Row => ({
    id: uid(), name, email: "", role, source, fit, flags, status, is_sample: true,
    created_at: ago(days), updated_at: ago(days), seed_status: status, seed_days: days,
  });
  return {
    apps: [
      s("Jordan Ellis", "icu-night-rn", "PracticeLink", "passed", [], "received", 1),
      s("Priya Raman", "icu-night-rn", "Indeed", "flagged", ["No ACLS yet"], "received", 2),
      s("Marcus Webb", "icu-night-rn", "Careers site", "passed", [], "qualified", 0),
      s("Ana Torres", "ed-rn", "Indeed", "passed", [], "interview", 3),
      s("Sam Okafor", "med-surg-night-rn", "Indeed", "flagged", ["Days only"], "received", 6),
    ],
    reviews: [],
  };
}
function read(): DB {
  try { const v = window.localStorage.getItem(KEY); if (v) return JSON.parse(v); } catch { /* fall through */ }
  const db = seed(); write(db); return db;
}
function write(db: DB) { window.localStorage.setItem(KEY, JSON.stringify(db)); }
const pub = ({ email: _e, seed_status: _s, seed_days: _d, last_move: _m, ...r }: Row) => r;
const pause = () => new Promise((r) => setTimeout(r, 60));

const MOVES: Record<Status, Status[]> = {
  received: ["qualified", "interview", "rejected"],
  qualified: ["interview", "rejected", "hired"],
  interview: ["hired", "rejected"],
  rejected: [],
  hired: [],
};

export async function proto_apply(a: { p_name: string; p_email: string; p_role: string; p_source: string; p_flags: string[] }) {
  await pause();
  if (!a.p_name?.trim()) throw new Error("name is required");
  if (!/^\S+@\S+\.\S+$/.test(a.p_email ?? "")) throw new Error("a valid email is required");
  if (!ROLES.includes(a.p_role) || !SOURCES.includes(a.p_source)) throw new Error("invalid role or source");
  const db = read();
  const now = new Date().toISOString();
  const row: Row = { id: uid(), name: a.p_name.trim(), email: a.p_email.trim(), role: a.p_role, source: a.p_source as Board,
    fit: a.p_flags.length ? "flagged" : "passed", flags: a.p_flags, status: "received", is_sample: false, created_at: now, updated_at: now };
  db.apps.push(row); write(db);
  return row.id;
}
export async function proto_list_applications() {
  await pause();
  const db = read();
  const real = db.apps.filter((a) => !a.is_sample).sort((x, y) => y.created_at.localeCompare(x.created_at)).slice(0, 100);
  const samples = db.apps.filter((a) => a.is_sample).sort((x, y) => (x.seed_days! - y.seed_days!) || x.name.localeCompare(y.name));
  return [...real, ...samples].map(pub);
}
export async function proto_get_application(id: string) {
  await pause();
  const r = read().apps.find((a) => a.id === id);
  return r ? [pub(r)] : [];
}
export async function proto_set_status(id: string, to: Status) {
  await pause();
  const db = read();
  const r = db.apps.find((a) => a.id === id);
  if (!r) throw new Error("application not found");
  if (r.status === to) return to;
  const undo = r.status === "rejected" && ["received", "qualified", "interview"].includes(to) && !!r.last_move && Date.now() - r.last_move < 30000;
  if (!MOVES[r.status].includes(to) && !undo) throw new Error(`cannot move from ${r.status} to ${to}`);
  r.status = to; r.updated_at = new Date().toISOString(); r.last_move = Date.now();
  write(db);
  return to;
}
export async function proto_save_review(role: string, items: unknown, note: string) {
  await pause();
  if (!Array.isArray(items) || items.length > 10) throw new Error("invalid items");
  const db = read();
  const id = uid();
  db.reviews.push({ id, role, items, note: note?.trim() || null }); write(db);
  return id;
}
export async function proto_dashboard_counts() {
  await pause();
  const out: Record<string, { role: string; source: Board; applicants: number; qualified: number }> = {};
  for (const a of read().apps.filter((x) => !x.is_sample)) {
    const k = a.role + "|" + a.source;
    out[k] ??= { role: a.role, source: a.source, applicants: 0, qualified: 0 };
    out[k].applicants++;
    if (["qualified", "interview", "hired"].includes(a.status)) out[k].qualified++;
  }
  return Object.values(out);
}
export async function proto_reset_samples() {
  await pause();
  const db = read();
  for (const a of db.apps) if (a.is_sample) { a.status = a.seed_status!; a.updated_at = ago(a.seed_days!); }
  write(db);
}
