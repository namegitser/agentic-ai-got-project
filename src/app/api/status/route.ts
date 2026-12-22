import { NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/backend/auth/session";
import { aiConfig } from "@/backend/llm/openrouter";

// GET /api/status: whether runs can start. Never returns the key.
export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { ready } = aiConfig();
  return NextResponse.json({ aiReady: ready });
}
