import { after, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/backend/auth/session";
import { callOpenRouter, modelPlan } from "@/backend/llm/openrouter";
import { loadPromptLibrary } from "@/backend/tribunal/promptFiles";
import { checkRunLimits } from "@/backend/auth/rateLimit";
import { supabaseRunStore } from "@/backend/database/runStore";
import { createAdminClient } from "@/backend/database/adminClient";
import { runTribunal } from "@/backend/tribunal/orchestrator";
import { validateChargeSheet, versionSchema } from "@/shared/validate";
import { AGENT_KEYS, AGENTS, ADVOCATE_KEYS } from "@/shared/types";

// Two stages of up to 90 s each, plus database writes, run in after().
export const maxDuration = 300;

// POST /api/runs: start a run (SPEC.md section 10.1).
// Body: { chargeSheet, version: "single" | "multi" }.
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "The request was not valid JSON." }, { status: 400 });
  }
  const input = (body ?? {}) as { chargeSheet?: unknown; version?: unknown };

  const version = versionSchema.safeParse(input.version);
  if (!version.success) {
    return NextResponse.json({ error: "Choose version 1 or version 2." }, { status: 400 });
  }

  // Which model plays each participant. Missing configuration is a clear
  // 503, never a made-up answer (CLAUDE.md rule 12).
  const plan = modelPlan(version.data);
  if (!plan.ready) return NextResponse.json({ error: plan.reason }, { status: 503 });

  const sheet = validateChargeSheet(input.chargeSheet);
  if (!sheet.ok) {
    return NextResponse.json(
      { error: "Some fields of the charge sheet need fixing.", fieldErrors: sheet.errors },
      { status: 400 },
    );
  }

  // A database or file error here must answer clearly, with no run started.
  let admin: ReturnType<typeof createAdminClient>;
  let library: Awaited<ReturnType<typeof loadPromptLibrary>>;
  try {
    admin = createAdminClient();
    const limits = await checkRunLimits(admin, user.id);
    if (!limits.ok) return NextResponse.json({ error: limits.message }, { status: limits.status });
    library = await loadPromptLibrary();
  } catch {
    return NextResponse.json({ error: "Could not start the run. Try again." }, { status: 500 });
  }

  const { models } = plan;
  const { data: run, error: runError } = await admin
    .from("runs")
    .insert({
      user_id: user.id,
      case_id: sheet.value.caseId,
      charge_sheet: sheet.value,
      version: version.data,
      // Version 1: the one model. Version 2: all seven, in agent order.
      model: version.data === "single" ? models.jon_snow : AGENT_KEYS.map((k) => models[k]).join(", "),
      status: "running",
    })
    .select("id")
    .single();
  if (runError || !run) {
    return NextResponse.json({ error: "Could not start the run. Try again." }, { status: 500 });
  }

  const { error: outputsError } = await admin.from("outputs").insert(
    AGENT_KEYS.map((agent) => ({
      run_id: run.id,
      agent,
      role: (ADVOCATE_KEYS as readonly string[]).includes(agent) ? "advocate" : "judge",
      model: models[agent],
      status: "pending",
    })),
  );
  if (outputsError) {
    await admin.from("runs").delete().eq("id", run.id);
    return NextResponse.json({ error: "Could not start the run. Try again." }, { status: 500 });
  }

  after(() =>
    runTribunal({
      sheet: sheet.value,
      library,
      callModel: callOpenRouter,
      models,
      store: supabaseRunStore(admin, run.id),
    }),
  );

  return NextResponse.json({ runId: run.id }, { status: 201 });
}

// GET /api/runs: the signed-in user's runs, newest first.
export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("runs")
    .select("id, case_id, version, status, created_at, finished_at, outputs(agent, status, content)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return NextResponse.json({ error: "Could not load your runs." }, { status: 500 });

  // Verdicts are listed one per judge, never combined.
  const runs = data.map((r) => ({
    id: r.id,
    caseId: r.case_id,
    version: r.version,
    status: r.status,
    createdAt: r.created_at,
    finishedAt: r.finished_at,
    verdicts: (r.outputs ?? [])
      .filter((o) => o.agent.startsWith("judge_"))
      .sort((a, b) => a.agent.localeCompare(b.agent))
      .map((o) => ({
        judge: AGENTS[o.agent as keyof typeof AGENTS].name,
        status: o.status,
        verdict: o.status === "ok" ? (o.content as { verdict?: string } | null)?.verdict ?? null : null,
      })),
  }));
  return NextResponse.json({ runs });
}
