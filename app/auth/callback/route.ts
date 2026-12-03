/**
 * /auth/callback — Supabase Auth redirect landing (PKCE flow).
 *
 * Email links (signup confirmation, password recovery) point here
 * with a one-time `code`; this exchanges it for a session (cookies
 * are set by the SSR client) and forwards to `next` — a same-origin
 * path only. Password recovery links use
 * next=/reset-password?mode=update.
 */

import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/";
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  const supabase = await createServerClient();
  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }
  return NextResponse.redirect(`${origin}/login`);
}
