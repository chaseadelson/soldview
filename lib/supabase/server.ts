/**
 * lib/supabase/server.ts — server-side Supabase clients (RSC / route handlers).
 *
 * Two flavours:
 *  - createServerClient() — cookie-bound client acting AS the signed-in user;
 *    row-level security applies. Use this for almost everything.
 *  - createServiceRoleClient() — uses SUPABASE_SERVICE_ROLE_KEY and BYPASSES
 *    RLS. Admin jobs only (e.g. admin dashboard aggregates, webhooks).
 *    The service-role key must never reach the browser.
 *
 * Both return null when env is unset so pages can degrade to demo mode.
 */

import { createServerClient as createSsrServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

/** Cookie-bound server client (RLS applies), or null in demo mode. */
export async function createServerClient(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured()) return null;
  const cookieStore = await cookies();
  return createSsrServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component — cookie writes are handled by
            // middleware/proxy in that case. Safe to ignore here.
          }
        },
      },
    },
  );
}

/** Service-role client (bypasses RLS) for trusted server-side admin work only. */
export function createServiceRoleClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
