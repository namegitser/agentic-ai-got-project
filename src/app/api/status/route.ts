import { NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/backend/auth/session";
import { modelPlan } from "@/backend/llm/openrouter";
import { VERSIONS } from "@/shared/types";

// GET /api/status: which versions can start a run, and with which
// models. Never returns the key.
export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const versions = Object.fromEntries(
    VERSIONS.map((v) => {
      const plan = modelPlan(v);
      return [v, plan.ready ? { ready: true, models: plan.models } : { ready: false, reason: plan.reason }];
    }),
  );
  return NextResponse.json({ aiReady: VERSIONS.some((v) => modelPlan(v).ready), versions });
}
