"use client";

/**
 * Password reset, both halves:
 *  - Request (initialMode "request"): enter an email →
 *    supabase.auth.resetPasswordForEmail with a redirect back through
 *    /auth/callback?next=/reset-password?mode=update.
 *  - Update (initialMode "update"): the recovery link has already
 *    exchanged its code for a session (see app/auth/callback), so a
 *    signed-in user here may set a new password via
 *    auth.updateUser(). After saving we sign out, so the new password
 *    is what logs them back in.
 *
 * Demo mode (no Supabase) shows the same notice pattern as AuthForm.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function ResetPasswordClient({
  initialMode,
}: {
  initialMode: "request" | "update";
}) {
  const configured = isSupabaseConfigured();
  const [mode, setMode] = useState<"request" | "update" | "sent" | "done">(
    initialMode,
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Update mode only makes sense with a live (recovery) session —
  // without one, fall back to the request form with an explanation.
  useEffect(() => {
    if (initialMode !== "update") return;
    const supabase = getBrowserClient();
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        setMode("request");
        setMessage(
          "That reset link has expired or was already used — request a fresh one below.",
        );
      }
    });
  }, [initialMode]);

  async function requestReset(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getBrowserClient();
    if (!supabase) {
      setMessage(
        "Demo mode — password reset is disabled until Supabase is connected.",
      );
      return;
    }
    setBusy(true);
    setMessage(null);
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password?mode=update")}`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });
    setBusy(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    setMode("sent");
  }

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setBusy(false);
      setMessage(error.message);
      return;
    }
    await supabase.auth.signOut();
    setBusy(false);
    setMode("done");
  }

  const inputCls =
    "w-full rounded-none border-0 border-b border-forest/25 bg-transparent px-0 py-2.5 text-base text-forest outline-none transition-colors placeholder:text-forest/35 focus:border-forest";
  const labelCls =
    "mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-forest/55";

  if (mode === "sent") {
    return (
      <p className="border-l-2 border-forest bg-forest/[0.04] p-3.5 text-sm text-forest">
        Check your email — if an account exists for that address, a
        password reset link is on its way. The link lands back here so
        you can set a new password.
      </p>
    );
  }

  if (mode === "done") {
    return (
      <p className="border-l-2 border-forest bg-forest/[0.04] p-3.5 text-sm text-forest">
        Password updated.{" "}
        <Link href="/login" className="font-semibold underline underline-offset-4">
          Log in with your new password
        </Link>
        .
      </p>
    );
  }

  return (
    <form
      onSubmit={mode === "update" ? updatePassword : requestReset}
      className="space-y-7"
    >
      {!configured && (
        <div className="flex gap-2 border border-forest/15 bg-forest/[0.04] p-3.5 text-sm text-forest">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest/50" aria-hidden />
          <p>
            <strong>Demo mode</strong> — connect Supabase to enable
            password reset.
          </p>
        </div>
      )}

      {mode === "request" ? (
        <div>
          <label className={labelCls} htmlFor="reset-email">
            Email
          </label>
          <input
            id="reset-email"
            type="email"
            className={inputCls}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </div>
      ) : (
        <div>
          <label className={labelCls} htmlFor="new-password">
            New password
          </label>
          <input
            id="new-password"
            type="password"
            className={inputCls}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
          />
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full bg-forest px-4 py-3.5 font-semibold text-white transition-colors hover:bg-forest-light disabled:opacity-60"
      >
        {busy
          ? "Working…"
          : mode === "update"
            ? "Set new password"
            : "Send reset link"}
      </button>

      {message && (
        <p className="border-l-2 border-forest bg-forest/[0.04] p-3.5 text-sm text-forest">
          {message}
        </p>
      )}
    </form>
  );
}
