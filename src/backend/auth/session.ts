import "server-only";

import { NextResponse } from "next/server";
import { createClient } from "@/backend/database/serverClient";

export type SessionUser = { id: string; email: string | null };

// Verifies the session with the Supabase Auth server (not just by
// decoding the cookie) and returns the user, or null.
export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? null };
}

export function unauthorized() {
  return NextResponse.json(
    { error: "You're not signed in. Log in and try again." },
    { status: 401 },
  );
}
