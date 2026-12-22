import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export const STALE_RUN_MINUTES = 10;

export function runsPerHour(): number {
  const n = Number.parseInt(process.env.RUNS_PER_HOUR ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : 5;
}

export type LimitCheck =
  | { ok: true }
  | { ok: false; status: 409 | 429; message: string };

// SPEC.md section 9: at most RUNS_PER_HOUR runs in a rolling hour, and
// one running run at a time. A run still "running" after
// STALE_RUN_MINUTES is treated as dead and does not block new runs.
export async function checkRunLimits(admin: SupabaseClient, userId: string): Promise<LimitCheck> {
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const staleBefore = new Date(Date.now() - STALE_RUN_MINUTES * 60 * 1000).toISOString();

  const [recent, running] = await Promise.all([
    admin.from("runs").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", hourAgo),
    admin
      .from("runs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "running")
      .gte("created_at", staleBefore),
  ]);
  if (recent.error || running.error) {
    throw new Error(`rate limit check failed: ${(recent.error ?? running.error)!.message}`);
  }

  if ((running.count ?? 0) > 0) {
    return { ok: false, status: 409, message: "A run is already in progress. Wait for it to finish." };
  }
  const limit = runsPerHour();
  if ((recent.count ?? 0) >= limit) {
    return { ok: false, status: 429, message: `You've reached ${limit} runs this hour. Try again later.` };
  }
  return { ok: true };
}
