/**
 * lib/supabase/middleware.ts — session refresh for Next.js middleware.
 *
 * Standard @supabase/ssr pattern: build a cookie-bound server client, call
 * `auth.getUser()` so an expired access token is refreshed, and pass any
 * refreshed cookies back on the response. Without this, server components
 * see stale sessions and users get randomly signed out.
 *
 * DEMO MODE: when the Supabase env vars are unset there is no session to
 * refresh, so the request passes straight through.
 */

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return supabaseResponse; // Demo mode — nothing to refresh.
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  // IMPORTANT: getUser() revalidates the token with Supabase Auth and is
  // what triggers the refresh + cookie rewrite above. Do not replace it
  // with getSession() here, and do not insert logic between client creation
  // and this call.
  await supabase.auth.getUser();

  return supabaseResponse;
}
