"use client";

/**
 * Login wiring for the auth set's LoginScreen (components/auth):
 * the screen only draws; this performs the real Supabase sign-in,
 * exactly as components/AuthForm did in login mode —
 *  - a sanitized `next` return path (passed down by the server page)
 *    wins over the role home;
 *  - otherwise the new session's profiles.role routes to that role's
 *    dashboard (agent → /agent, installer → /installer,
 *    admin → /admin), with the user-metadata role as fallback;
 *  - demo mode (Supabase env unset) returns the demo notice as the
 *    screen's error string instead of pretending to sign anyone in.
 * Returning a string shows it on the screen; returning nothing means
 * a redirect has been issued.
 */

import { useRouter } from "next/navigation";
import LoginScreen from "./LoginScreen";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { isUserRole, roleHome } from "@/lib/roles";

const DEMO_MESSAGE =
  "Demo mode — accounts are disabled until Supabase is connected. See the README's setup steps.";

export default function LoginClient({ next }: { next?: string }) {
  const router = useRouter();

  return (
    <LoginScreen
      onLogin={async (email, password) => {
        const supabase = isSupabaseConfigured() ? getBrowserClient() : null;
        if (!supabase) return DEMO_MESSAGE;

        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) return error.message;

        // A return path (e.g. /order sent us here) wins over the
        // role home — the destination page guards its own role.
        if (next) {
          router.push(next);
          router.refresh();
          return;
        }

        // Route to the dashboard that matches the profile role.
        let destination: string | null = null;
        if (data.user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", data.user.id)
            .maybeSingle();
          if (isUserRole(profile?.role)) {
            destination = roleHome[profile.role];
          } else if (isUserRole(data.user.user_metadata?.role)) {
            // Fallback for accounts whose profiles row doesn't exist
            // yet (e.g. created before the signup trigger was applied).
            destination = roleHome[data.user.user_metadata.role];
          }
        }
        if (destination) {
          router.push(destination);
          router.refresh();
          return;
        }
        return "Signed in — but this account has no profile yet, so there's no dashboard to open. If you just signed up, confirm your email first; otherwise contact support.";
      }}
    />
  );
}
