import { supabase } from "./supabase";
import type { Applicant, Board, Status } from "./demo";
import * as local from "./protoDbLocal";

// NEXT_PUBLIC_PROTO_DB=local swaps Supabase for a stand-in kept in this browser
// (loop tests and offline demos); NEXT_PUBLIC_PROTO_DB=offline makes every call fail,
// to test the error messages. Unset (the live site) means Supabase.
const MODE = process.env.NEXT_PUBLIC_PROTO_DB ?? "supabase";

async function rpc(fn: string, args: Record<string, unknown> = {}): Promise<{ data: unknown; error: { message: string } | null }> {
  if (MODE === "offline") return { data: null, error: { message: "offline test mode" } };
  if (MODE === "local") {
    try {
      const a = args as Record<string, never>; // narrow per call below
      const data =
        fn === "proto_apply" ? await local.proto_apply(args as unknown as Parameters<typeof local.proto_apply>[0]) :
        fn === "proto_list_applications" ? await local.proto_list_applications() :
        fn === "proto_get_application" ? await local.proto_get_application(a.p_id) :
        fn === "proto_set_status" ? await local.proto_set_status(a.p_id, a.p_to) :
        fn === "proto_save_review" ? await local.proto_save_review(a.p_role, a.p_items, a.p_note) :
        fn === "proto_dashboard_counts" ? await local.proto_dashboard_counts() :
        fn === "proto_reset_samples" ? await local.proto_reset_samples() : undefined;
      return { data: data ?? null, error: null };
    } catch (e) {
      return { data: null, error: { message: (e as Error).message } };
    }
  }
  const { data, error } = await supabase.rpc(fn, args);
  return { data, error };
}

// Saved in Supabase (see supabase/migrations/0006_role_pages_prototype.sql).
// Every call goes through a database function; contact details are write-only.

type Row = {
  id: string; name: string; role: string; source: Board; fit: "passed" | "flagged";
  flags: string[]; status: Status; is_sample: boolean; created_at: string; updated_at: string;
};

const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));

const toApplicant = (r: Row, mineId: string | null): Applicant => ({
  id: r.id, name: r.name, role: r.role, source: r.source, fit: r.fit, flags: r.flags ?? [],
  status: r.status, days: daysSince(r.updated_at), mine: r.id === mineId, sample: r.is_sample,
});

function fail(error: { message: string } | null): never {
  throw new Error(error?.message || "Something went wrong");
}

export async function apply(input: {
  name: string; email: string; phone: string; license: string; resumeName: string;
  role: string; source: Board; flags: string[];
}): Promise<string> {
  const { data, error } = await rpc("proto_apply", {
    p_name: input.name, p_email: input.email, p_phone: input.phone, p_license: input.license,
    p_resume_name: input.resumeName, p_role: input.role, p_source: input.source, p_flags: input.flags,
  });
  if (error || !data) fail(error);
  return data as string;
}

export async function listApplicants(mineId: string | null): Promise<Applicant[]> {
  const { data, error } = await rpc("proto_list_applications");
  if (error) fail(error);
  const list = ((data ?? []) as Row[]).map((r) => toApplicant(r, mineId));
  // the visitor's own application first, then real ones, then the samples
  return [...list.filter((a) => a.mine), ...list.filter((a) => !a.mine)];
}

export async function getApplication(id: string): Promise<Applicant | null> {
  const { data, error } = await rpc("proto_get_application", { p_id: id });
  if (error) fail(error);
  const row = ((data ?? []) as Row[])[0];
  return row ? toApplicant(row, id) : null;
}

export async function setStatus(id: string, to: Status): Promise<void> {
  const { error } = await rpc("proto_set_status", { p_id: id, p_to: to });
  if (error) fail(error);
}

export async function saveReview(role: string, items: { id: string; label: string; value: string }[], note: string): Promise<string> {
  const { data, error } = await rpc("proto_save_review", { p_role: role, p_items: items, p_note: note });
  if (error || !data) fail(error);
  return data as string;
}

export type Count = { role: string; source: Board; applicants: number; qualified: number };
export async function dashboardCounts(): Promise<Count[]> {
  const { data, error } = await rpc("proto_dashboard_counts");
  if (error) fail(error);
  return ((data ?? []) as Count[]).map((c) => ({ ...c, applicants: Number(c.applicants), qualified: Number(c.qualified) }));
}

export async function resetSamples(): Promise<void> {
  const { error } = await rpc("proto_reset_samples");
  if (error) fail(error);
}
