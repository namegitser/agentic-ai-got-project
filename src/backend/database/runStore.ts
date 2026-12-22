import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { RunStore } from "@/backend/tribunal/orchestrator";
import type { AgentKey } from "@/shared/types";

const RAW_LIMIT = 20_000;

// Writes run progress with the admin client. Every write is scoped to
// one run id that the server created for the verified user.
export function supabaseRunStore(admin: SupabaseClient, runId: string): RunStore {
  const now = () => new Date().toISOString();

  async function updateOutput(agent: AgentKey, values: Record<string, unknown>) {
    const { error } = await admin.from("outputs").update(values).eq("run_id", runId).eq("agent", agent);
    if (error) throw new Error(`saving ${agent} failed: ${error.message}`);
  }

  return {
    markRunning: (agent) => updateOutput(agent, { status: "running", started_at: now() }),
    saveOk: (agent, content, raw) =>
      updateOutput(agent, { status: "ok", content, raw: raw.slice(0, RAW_LIMIT), error: null, finished_at: now() }),
    saveFailed: (agent, error, raw) =>
      updateOutput(agent, {
        status: "failed",
        content: null,
        raw: raw ? raw.slice(0, RAW_LIMIT) : null,
        error,
        finished_at: now(),
      }),
    saveSkipped: (agent, reason) =>
      updateOutput(agent, { status: "skipped", content: null, error: reason, finished_at: now() }),
    async finishRun(status, error) {
      const { error: dbError } = await admin
        .from("runs")
        .update({ status, error: error ?? null, finished_at: now() })
        .eq("id", runId);
      if (dbError) throw new Error(`saving run status failed: ${dbError.message}`);
    },
  };
}
