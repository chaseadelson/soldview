"use client";

/** Sign-out control. Lives at the bottom of the settings pages
 *  (moved out of the header, Chase 2026-12-17). Clears the Supabase
 *  session, then returns to the public home page with a refreshed
 *  server render. Pass `className` to restyle the button (e.g. the
 *  full-width settings variant); the sign-out action is unchanged. */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/client";

export default function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(true);
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={() => void signOut()}
      disabled={busy}
      className={
        className ??
        "inline-flex items-center gap-1.5 hover:text-accent disabled:opacity-60"
      }
    >
      <LogOut className="h-4 w-4" aria-hidden />
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
