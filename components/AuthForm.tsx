"use client";

/**
 * Auth form used by /login and /signup.
 *
 * DEMO MODE: when Supabase env vars are unset, `getBrowserClient()` returns
 * null and the form shows a clear notice instead of pretending to sign
 * anyone in. When Supabase is connected, this performs real email/password
 * auth:
 *  - Signup passes name, role and (optional) phone as user metadata
 *    (`options.data`); the `handle_new_user` database trigger (migration
 *    20261202000002) copies them into `profiles` + the role stub table.
 *    The role picker only offers agent/installer — admin can never be
 *    self-assigned, here or in the trigger.
 *  - Login looks up the new session's `profiles.role` and routes the
 *    user to their dashboard: agent → /agent, installer → /installer,
 *    admin → /admin.
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { isUserRole, roleHome } from "@/lib/roles";
import { Info } from "lucide-react";

export default function AuthForm({
  mode,
  next,
}: {
  mode: "login" | "signup";
  /** Post-login return path (e.g. /order), sanitized by the page. */
  next?: string;
}) {
  const configured = isSupabaseConfigured();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"agent" | "installer">("agent");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getBrowserClient();
    if (!supabase) {
      setMessage(
        "Demo mode — accounts are disabled until Supabase is connected. See the README's setup steps.",
      );
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      if (mode === "signup") {
        // Metadata is what the handle_new_user trigger reads to build
        // the profiles row — role here can only be agent/installer.
        const metadata: Record<string, string> = { name, role };
        if (phone.trim()) metadata.phone = phone.trim();
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: metadata },
        });
        if (error) throw error;
        setMessage("Account created — check your email to confirm, then log in.");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;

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
        setMessage(
          "Signed in — but this account has no profile yet, so there's no dashboard to open. If you just signed up, confirm your email first; otherwise contact support.",
        );
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "w-full rounded-none border-0 border-b border-forest/25 bg-transparent px-0 py-2.5 text-base text-forest outline-none transition-colors placeholder:text-forest/35 focus:border-forest";

  return (
    <form onSubmit={onSubmit} className="space-y-7">
      {!configured && (
        <div className="flex gap-2 border border-forest/15 bg-forest/[0.04] p-3.5 text-sm text-forest">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest/50" aria-hidden />
          <p>
            <strong>Demo mode</strong> — connect Supabase to enable accounts.
            Add your project keys to <code>.env.local</code> (see{" "}
            <code>.env.example</code>) and this form goes live.
          </p>
        </div>
      )}

      {mode === "signup" && (
        <>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-forest/55" htmlFor="name">
              Full name
            </label>
            <input
              id="name"
              className={inputCls}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="name"
            />
          </div>
          <div>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-forest/55">I am a…</span>
            <div className="grid grid-cols-2 gap-2">
              {(["agent", "installer"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`border-b-2 bg-transparent px-1 py-2.5 text-left text-sm font-semibold capitalize transition-colors ${
                    role === r
                      ? "border-forest text-forest"
                      : "border-forest/15 text-forest/45 hover:text-forest/70"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-forest/55" htmlFor="phone">
              Phone <span className="font-normal normal-case tracking-normal text-forest/45">(optional)</span>
            </label>
            <input
              id="phone"
              type="tel"
              className={inputCls}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
            />
          </div>
        </>
      )}

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-forest/55" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          className={inputCls}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-forest/55" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          className={inputCls}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
        />
        {mode === "login" && (
          <p className="mt-2 text-right text-sm">
            <Link
              href="/reset-password"
              className="font-medium text-forest/60 underline-offset-4 hover:text-forest hover:underline"
            >
              Forgot your password?
            </Link>
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full bg-forest px-4 py-3.5 font-semibold text-white transition-colors hover:bg-forest-light disabled:opacity-60"
      >
        {busy ? "Working…" : mode === "signup" ? "Create account" : "Log in"}
      </button>

      {message && (
        <p className="border-l-2 border-forest bg-forest/[0.04] p-3.5 text-sm text-forest">
          {message}
        </p>
      )}
    </form>
  );
}
