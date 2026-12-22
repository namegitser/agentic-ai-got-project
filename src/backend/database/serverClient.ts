import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL, assertPublicEnv } from "@/shared/env";

// Supabase client for Route Handlers, acting as the signed-in user.
// Row Level Security applies to every query made with it.
export async function createClient() {
  // Read cookies first: it marks the route as request-time, so the build
  // never prerenders it (and never needs Supabase values to succeed).
  const cookieStore = await cookies();
  assertPublicEnv();

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a context that cannot set cookies; the proxy
          // refreshes the session on the next request instead.
        }
      },
    },
  });
}
