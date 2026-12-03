/**
 * lib/auth.ts — server-side role helpers for the dashboards.
 *
 * `requireRole()` is called at the top of each role dashboard page:
 *  - Demo mode (Supabase env unset): returns immediately — the shells
 *    render openly with their demo labels, exactly as before.
 *  - Signed out: redirects to /login.
 *  - Signed in with a different role: redirects to that role's own
 *    dashboard (agent → /agent, installer → /installer, admin → /admin).
 *  - Signed in but no profiles row yet (e.g. an account created before
 *    the on-signup trigger migration was applied): redirects to /.
 *
 * This is a UX guard, not the security boundary — the draft RLS
 * policies in the database are what actually protect the data, and they
 * get their full hardening pass before real users arrive.
 */

import { redirect } from "next/navigation";
import { createServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { isUserRole, roleHome, type UserRole } from "@/lib/roles";

export { roleHome, type UserRole };

/** The signed-in user's profile role, or null (demo mode / signed out / no profile). */
export async function getCurrentRole(): Promise<UserRole | null> {
  const supabase = await createServerClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  return isUserRole(data?.role) ? data.role : null;
}

/** Guard a role dashboard page. See the file header for the exact rules. */
export async function requireRole(expected: UserRole): Promise<void> {
  if (!isSupabaseConfigured()) return; // Demo mode — shells render openly.

  const supabase = await createServerClient();
  if (!supabase) return;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = isUserRole(data?.role) ? data.role : null;
  if (!role) redirect("/");
  if (role !== expected) redirect(roleHome[role]);
}
