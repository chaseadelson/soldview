"use client";

/**
 * Agent account settings: name + phone on `profiles`, brokerage /
 * license / home town on `agent_profiles` — both scoped by RLS to the
 * signed-in agent's own rows.
 */

import { useState } from "react";
import SignOutButton from "@/components/SignOutButton";
import type { AgentSettingsData } from "@/lib/data";
import { getBrowserClient } from "@/lib/supabase/client";

const inputCls =
  "w-full rounded-md border border-forest/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
const labelCls = "mb-1 block text-sm font-medium";

export default function AgentSettingsForm({
  initial,
}: {
  initial: AgentSettingsData;
}) {
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [brokerage, setBrokerage] = useState(initial.brokerage ?? "");
  const [licenseNo, setLicenseNo] = useState(initial.licenseNo ?? "");
  const [homeTown, setHomeTown] = useState(initial.homeTown ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setMessage(null);
    setError(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setBusy(false);
      setError("You're signed out — log in again to save.");
      return;
    }
    const [profileRes, agentRes] = await Promise.all([
      supabase
        .from("profiles")
        .update({ name: name.trim(), phone: phone.trim() || null })
        .eq("id", user.id),
      supabase
        .from("agent_profiles")
        .update({
          brokerage: brokerage.trim() || null,
          license_no: licenseNo.trim() || null,
          home_town: homeTown.trim() || null,
        })
        .eq("profile_id", user.id),
    ]);
    setBusy(false);
    const failure = profileRes.error ?? agentRes.error;
    if (failure) {
      setError(failure.message);
      return;
    }
    setMessage("Saved.");
  }

  return (
    <form onSubmit={save}>
      <section className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-forest/5">
        <h2 className="font-bold">Account</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls} htmlFor="aname">Full name</label>
            <input id="aname" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          </div>
          <div>
            <label className={labelCls} htmlFor="aphone">Phone</label>
            <input id="aphone" type="tel" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
          </div>
          <div>
            <label className={labelCls} htmlFor="brokerage">Brokerage</label>
            <input id="brokerage" className={inputCls} value={brokerage} onChange={(e) => setBrokerage(e.target.value)} placeholder="Keller Williams…" />
          </div>
          <div>
            <label className={labelCls} htmlFor="license">License no.</label>
            <input id="license" className={inputCls} value={licenseNo} onChange={(e) => setLicenseNo(e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="town">Home town</label>
            <input id="town" className={inputCls} value={homeTown} onChange={(e) => setHomeTown(e.target.value)} placeholder="Winter Garden" />
          </div>
        </div>
      </section>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-accent px-5 py-3 font-semibold text-white hover:bg-accent-dark disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save changes"}
        </button>
        {message && <p className="text-sm font-medium text-forest">{message}</p>}
      </div>
      {error && (
        <p className="mt-3 rounded-md bg-accent/10 p-3 text-sm text-accent-dark ring-1 ring-accent/30">
          {error}
        </p>
      )}

      {/* Sign out lives here now, not in the header (Chase,
          2026-12-17) — very bottom of settings, below Save. */}
      <div className="mt-10 border-t border-forest/10 pt-6">
        <SignOutButton className="flex w-full items-center justify-center gap-2 rounded-md border border-forest/20 bg-white px-5 py-3 font-semibold text-forest hover:border-forest/40 hover:text-accent-dark disabled:opacity-60" />
      </div>
    </form>
  );
}
