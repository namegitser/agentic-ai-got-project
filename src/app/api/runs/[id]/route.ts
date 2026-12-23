import { NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/backend/auth/session";
import { STALE_RUN_MINUTES } from "@/backend/auth/rateLimit";
import { createAdminClient } from "@/backend/database/adminClient";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function notFound() {
  return NextResponse.json({ error: "Run not found." }, { status: 404 });
}

// GET /api/runs/:id: one run with its 7 outputs. Another user's run is
// a 404, the same as a run that does not exist (SPEC.md section 9).
export async function GET(_request: Request, ctx: RouteContext<"/api/runs/[id]">) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { id } = await ctx.params;
  if (!UUID.test(id)) return notFound();

  const admin = createAdminClient();
  const { data: run, error } = await admin
    .from("runs")
    .select("id, case_id, charge_sheet, version, model, status, error, created_at, finished_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load the run." }, { status: 500 });
  if (!run) return notFound();

  // A run that never finished (the server stopped mid-run) must not look
  // like it is still working forever: end it as failed.
  const ageMinutes = (Date.now() - new Date(run.created_at).getTime()) / 60_000;
  if (run.status === "running" && ageMinutes > STALE_RUN_MINUTES) {
    const reason = "The run stopped unexpectedly before it finished.";
    const finishedAt = new Date().toISOString();
    await admin
      .from("outputs")
      .update({ status: "failed", error: reason, finished_at: finishedAt })
      .eq("run_id", id)
      .in("status", ["pending", "running"]);
    await admin.from("runs").update({ status: "failed", error: reason, finished_at: finishedAt }).eq("id", id);
    run.status = "failed";
    run.error = reason;
    run.finished_at = finishedAt;
  }

  const { data: outputs, error: outputsError } = await admin
    .from("outputs")
    .select("agent, role, model, status, content, error, started_at, finished_at")
    .eq("run_id", id);
  if (outputsError) return NextResponse.json({ error: "Could not load the run." }, { status: 500 });

  return NextResponse.json({ run, outputs });
}
