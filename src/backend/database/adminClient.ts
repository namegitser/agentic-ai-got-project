import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL, assertPublicEnv } from "@/shared/env";

// Supabase client with the service role key. It bypasses Row Level
// Security, so use it only on the server, and only after the caller's
// identity has been verified. Every query must filter by user_id.
export function createAdminClient() {
  assertPublicEnv();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set in .env");
  }
  return createSupabaseClient(SUPABASE_URL, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
