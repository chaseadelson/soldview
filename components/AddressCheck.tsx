"use client";

/**
 * "Check my address before I book" (agent experience round 2).
 *
 * The agent enters an address (or just picks the town) and a service;
 * for every installer the panel answers three questions from data the
 * platform already holds: is the service offered at that address,
 * what does it cost when a set rate exists, and what's the
 * availability picture. The appointment window is always stated
 * honestly — confirmed at booking, because no installer publishes a
 * live calendar (see lib/addressCheck.ts).
 *
 * Rendered only for agent viewers (and signed-out/demo visitors, who
 * see the labelled demo listings): booking tooling is agent-only, so
 * installer and admin viewers never see this panel.
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import { MapPinCheck } from "lucide-react";
import {
  TOWN_GROUPS,
  checkAddress,
  detectTown,
} from "@/lib/addressCheck";
import { platformConfig, type ServiceId } from "@/lib/config";
import type { SeedInstaller } from "@/lib/seed";

export default function AddressCheck({
  installers,
}: {
  installers: SeedInstaller[];
}) {
  const [address, setAddress] = useState("");
  const [town, setTown] = useState<string>("");
  const [service, setService] = useState<ServiceId>("installation");

  const results = useMemo(
    () => (town ? checkAddress(installers, town, service) : []),
    [installers, town, service],
  );
  const bookableCount = results.filter((r) => r.bookable).length;

  const inputCls =
    "w-full rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

  return (
    <section className="mt-6 rounded-xl bg-card p-4 shadow-sm ring-1 ring-navy/5 sm:p-5">
      <h2 className="flex items-center gap-2 font-bold">
        <MapPinCheck className="h-5 w-5 text-accent" aria-hidden />
        Check my address before I book
      </h2>
      <p className="mt-1 text-sm text-navy/60">
        Tell us where the sign goes and what you need — we&apos;ll check
        every installer&apos;s coverage, services and rates against it
        before you commit to a booking.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="block text-sm font-medium sm:col-span-1">
          Property address{" "}
          <span className="font-normal text-navy/50">(optional)</span>
          <input
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              const detected = detectTown(e.target.value);
              if (detected) setTown(detected);
            }}
            placeholder="124 Magnolia Drive, Winter Garden"
            className={`mt-1 ${inputCls}`}
          />
        </label>
        <label className="block text-sm font-medium">
          Town
          <select
            value={town}
            onChange={(e) => setTown(e.target.value)}
            className={`mt-1 ${inputCls}`}
            aria-label="Town"
          >
            <option value="">Choose a town…</option>
            {TOWN_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.towns.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Service
          <select
            value={service}
            onChange={(e) => setService(e.target.value as ServiceId)}
            className={`mt-1 ${inputCls}`}
            aria-label="Service"
          >
            {platformConfig.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {town && (
        <div className="mt-4">
          <p className="text-sm font-medium">
            {bookableCount > 0
              ? `${bookableCount} installer${bookableCount === 1 ? "" : "s"} can take this job in ${town}:`
              : `No installer lists both ${town} and this service yet — the open board is the way to go.`}
          </p>
          <ul className="mt-3 space-y-3">
            {results.map((r) => (
              <li
                key={r.installer.id}
                className={`rounded-lg border p-4 ${
                  r.bookable
                    ? "border-accent/40 bg-accent/5"
                    : "border-navy/10"
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold">{r.installer.businessName}</p>
                  <p
                    className={`text-xs font-semibold ${r.bookable ? "text-accent-dark" : "text-navy/50"}`}
                  >
                    {r.headline}
                  </p>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-navy/70">
                  {r.explanation}
                </p>
                {r.bookable && (
                  <Link
                    href="/order"
                    className="mt-3 inline-block rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-light"
                  >
                    Book {r.serviceLabel.toLowerCase()} in {town}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
