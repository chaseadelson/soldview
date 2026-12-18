"use client";

/**
 * Installer storefront + account settings.
 *
 * Saves go straight to Supabase with the signed-in user's client:
 * name/phone land on `profiles` (own-row update policy), the
 * storefront fields on `installer_profiles` (own-row update policy).
 * The order flow's installer suggestions read the same rows live, so
 * edits show up in the installer's listing as soon as they're saved.
 */

import { useState } from "react";
import SignOutButton from "@/components/SignOutButton";
import { platformConfig, type ServiceId } from "@/lib/config";
import type { InstallerSettingsData } from "@/lib/data";
import { getBrowserClient } from "@/lib/supabase/client";

const inputCls =
  "w-full rounded-md border border-forest/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
const labelCls = "mb-1 block text-sm font-medium";

export default function InstallerSettingsForm({
  initial,
}: {
  initial: InstallerSettingsData;
}) {
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [businessName, setBusinessName] = useState(initial.businessName);
  const [baseTown, setBaseTown] = useState(initial.baseTown ?? "");
  const [coverage, setCoverage] = useState(initial.coverageTowns.join(", "));
  const [services, setServices] = useState<ServiceId[]>(initial.services);
  const [radius, setRadius] = useState(
    initial.serviceRadiusMiles != null
      ? String(initial.serviceRadiusMiles)
      : "",
  );
  const [available, setAvailable] = useState(initial.available);
  const [bio, setBio] = useState(initial.bio ?? "");
  const [bundlePrice, setBundlePrice] = useState(
    initial.bundlePriceCents != null
      ? String(initial.bundlePriceCents / 100)
      : "",
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [bundleWarning, setBundleWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggleService(id: ServiceId) {
    setServices((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id],
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getBrowserClient();
    if (!supabase) return;
    // Bundle price: blank = not offered; otherwise whole dollars.
    const bundleTrimmed = bundlePrice.trim();
    const bundleCents = bundleTrimmed
      ? Math.round(Number(bundleTrimmed) * 100)
      : null;
    if (
      bundleTrimmed &&
      (bundleCents == null || !Number.isFinite(bundleCents) || bundleCents < 0)
    ) {
      setError("Bundle price must be a dollar amount, or blank for no bundle.");
      return;
    }
    setBusy(true);
    setMessage(null);
    setBundleWarning(null);
    setError(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setBusy(false);
      setError("You're signed out — log in again to save.");
      return;
    }
    const coverageTowns = coverage
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const radiusNum = radius.trim() ? Number(radius) : null;

    const [profileRes, storefrontRes] = await Promise.all([
      supabase
        .from("profiles")
        .update({ name: name.trim(), phone: phone.trim() || null })
        .eq("id", user.id),
      supabase
        .from("installer_profiles")
        .update({
          business_name: businessName.trim(),
          base_town: baseTown.trim() || null,
          coverage_towns: coverageTowns,
          services,
          service_radius_miles:
            radiusNum != null && Number.isFinite(radiusNum) ? radiusNum : null,
          available,
          bio: bio.trim() || null,
        })
        .eq("profile_id", user.id),
    ]);
    const failure = profileRes.error ?? storefrontRes.error;
    if (failure) {
      setBusy(false);
      setError(failure.message);
      return;
    }
    // The bundle price lives in its own column (migration
    // 20261206000006) and saves separately, so a database that hasn't
    // taken that update yet keeps every other setting saving — the
    // bundle field just reports that it couldn't save yet.
    const bundleRes = await supabase
      .from("installer_profiles")
      .update({ bundle_price_cents: bundleCents })
      .eq("profile_id", user.id);
    setBusy(false);
    if (bundleRes.error) {
      setBundleWarning(
        "Everything else saved. The bundle price needs the latest database update before it can be saved — Hubert has the one-paste step.",
      );
    }
    setMessage("Saved — agents will see this in their installer suggestions now.");
  }

  return (
    <form onSubmit={save} className="space-y-8">
      <section className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-forest/5">
        <h2 className="font-bold">Storefront</h2>
        <p className="mt-1 text-sm text-forest/60">
          This is what agents see when Soldview suggests you for a job.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls} htmlFor="biz">Business name</label>
            <input id="biz" className={inputCls} value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="base">Base town</label>
            <input id="base" className={inputCls} value={baseTown} onChange={(e) => setBaseTown(e.target.value)} placeholder="Winter Garden" />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="coverage">
              Coverage towns <span className="text-forest/50">(comma-separated)</span>
            </label>
            <input id="coverage" className={inputCls} value={coverage} onChange={(e) => setCoverage(e.target.value)} placeholder="Winter Garden, Orlando, Winter Park" />
          </div>
          <div>
            <label className={labelCls} htmlFor="radius">Service radius (miles)</label>
            <input id="radius" type="number" min="0" className={inputCls} value={radius} onChange={(e) => setRadius(e.target.value)} placeholder="45" />
          </div>
          <label className="flex items-center justify-between rounded-lg bg-cream px-4 py-3 ring-1 ring-forest/5 sm:mt-6">
            <span className="text-sm font-medium">Accepting new jobs</span>
            <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} className="h-5 w-5 accent-[#1D4634]" aria-label="Accepting new jobs" />
          </label>
          <div className="sm:col-span-2">
            <span className={labelCls}>Services offered</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {platformConfig.services.map((s) => {
                const on = services.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleService(s.id)}
                    className={`rounded-lg border p-3 text-left text-sm font-medium ${
                      on
                        ? "border-accent bg-accent/5 ring-1 ring-accent"
                        : "border-forest/10 hover:border-forest/30"
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="bio">Bio</label>
            <textarea id="bio" className={inputCls} rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Two years posting signs across West Orange — same-day installs, photo proof on every job." />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="bundle">
              Install + Removal bundle <span className="text-forest/50">(optional)</span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-forest/50">$</span>
              <input id="bundle" type="number" min="0" step="1" className={`${inputCls} pl-7`} value={bundlePrice} onChange={(e) => setBundlePrice(e.target.value)} placeholder="75" />
            </div>
            <p className="mt-1 text-sm text-forest/50">
              One price covering an install AND its later removal —
              agents can pick it when they book, or book the install
              alone. The removal books at $0 against the bundle. Leave
              blank if you don&apos;t offer a bundle.
            </p>
            {bundleWarning && (
              <p className="mt-2 rounded-md bg-accent/10 p-3 text-sm text-accent-dark ring-1 ring-accent/30">
                {bundleWarning}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-forest/5">
        <h2 className="font-bold">Account</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls} htmlFor="pname">Full name</label>
            <input id="pname" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          </div>
          <div>
            <label className={labelCls} htmlFor="pphone">Phone</label>
            <input id="pphone" type="tel" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
          </div>
        </div>
      </section>

      <div className="flex items-center gap-3">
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
        <p className="rounded-md bg-accent/10 p-3 text-sm text-accent-dark ring-1 ring-accent/30">
          {error}
        </p>
      )}

      {/* Sign out lives here now, not in the header (Chase,
          2026-12-17) — very bottom of settings, below Save. */}
      <div className="border-t border-forest/10 pt-6">
        <SignOutButton className="flex w-full items-center justify-center gap-2 rounded-md border border-forest/20 bg-white px-5 py-3 font-semibold text-forest hover:border-forest/40 hover:text-accent-dark disabled:opacity-60" />
      </div>
    </form>
  );
}
