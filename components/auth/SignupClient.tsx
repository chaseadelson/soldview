"use client";

/**
 * Signup wiring for the auth set's SignupScreen (components/auth):
 * the screen only draws; this performs the real Supabase sign-up,
 * exactly as components/AuthForm did in signup mode —
 *  - name, role and phone go as user metadata
 *    (`options.data`); the `handle_new_user` database trigger
 *    (migration 20261202000002) copies them into `profiles` + the
 *    role stub table, so the phone the screen collects IS stored;
 *  - the role switch only offers agent/installer — admin can never
 *    be self-assigned, here or in the trigger;
 *  - on success the flow stays on the screen with the same message
 *    the old form showed ("check your email to confirm, then log
 *    in") — the screen's only message channel is its alert box, so
 *    the confirmation rides there (see the integration report);
 *  - demo mode (Supabase env unset) returns the demo notice.
 * `hidePrices` implements the v2.9 rule (no subscription marketing
 * for signed-in users): the server page passes it when a session
 * exists, blanking the screen's per-role price lines.
 */

import SignupScreen, { type SignupData } from "./SignupScreen";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

const DEMO_MESSAGE =
  "Demo mode — accounts are disabled until Supabase is connected. See the README's setup steps.";

export default function SignupClient({
  hidePrices = false,
  defaultRole = "agent",
}: {
  hidePrices?: boolean;
  defaultRole?: "agent" | "installer";
}) {
  return (
    <SignupScreen
      defaultRole={defaultRole}
      priceLine={
        hidePrices ? { agent: "", installer: "" } : undefined
      }
      onSignup={async ({ role, fullName, email, phone, password }: SignupData) => {
        const supabase = isSupabaseConfigured() ? getBrowserClient() : null;
        if (!supabase) return DEMO_MESSAGE;

        // Metadata is what the handle_new_user trigger reads to build
        // the profiles row — role here can only be agent/installer.
        // Phone is required by the screen (owner's call, 2026-12-31).
        const metadata: Record<string, string> = { name: fullName, role, phone: phone.trim() };
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: metadata },
        });
        if (error) return error.message;
        return "Account created — check your email to confirm, then log in.";
      }}
    />
  );
}
