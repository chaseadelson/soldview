"use client";

/** Marketplace browse with client-side search + filters over the installer
 *  list. In production the same filters become a Supabase query against
 *  installer_profiles (town = any(coverage_towns), service, verified). */

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { SeedInstaller } from "@/lib/seed";
import { platformConfig } from "@/lib/config";
import InstallerCard from "./InstallerCard";
import AddressCheck from "./AddressCheck";
import DemoBadge from "./DemoBadge";

export default function MarketplaceClient({
  installers,
  live = false,
  canBook = true,
}: {
  installers: SeedInstaller[];
  /** True when the listings came from Supabase; false = labelled seed data. */
  live?: boolean;
  /** False for installer/admin viewers — booking CTAs are agent-only. */
  canBook?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [town, setTown] = useState("All towns");
  const [service, setService] = useState("all");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(false);

  const towns = platformConfig.coverage.coreTowns;

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return installers.filter((i) => {
      if (town !== "All towns" && !i.coverageTowns.includes(town)) return false;
      if (service !== "all" && !i.services.some((s) => s.service === service))
        return false;
      if (verifiedOnly && !i.verified) return false;
      if (availableOnly && !i.availableThisWeek) return false;
      if (
        q &&
        !`${i.businessName} ${i.ownerName} ${i.baseTown}`
          .toLowerCase()
          .includes(q)
      )
        return false;
      return true;
    });
  }, [installers, query, town, service, verifiedOnly, availableOnly]);

  const selectCls =
    "rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent";

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">Find an installer</h1>
        {!live && <DemoBadge />}
      </div>
      <p className="mt-1 text-sm text-navy/70">
        Verified Orlando-area installers, compared on reviews, photos,
        inventory and availability.
        {!live &&
          " Demo profiles — real installers join at launch, and signed-in accounts see live listings here."}
      </p>

      {canBook && <AddressCheck installers={installers} />}

      <div className="mt-5 flex flex-col gap-3 rounded-xl bg-card p-4 shadow-sm ring-1 ring-navy/5 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="relative flex-1 sm:min-w-56">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy/40"
            aria-hidden
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, business or town…"
            className="w-full rounded-md border border-navy/15 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
          />
        </label>
        <select
          value={town}
          onChange={(e) => setTown(e.target.value)}
          className={selectCls}
          aria-label="Town"
        >
          <option>All towns</option>
          {towns.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          value={service}
          onChange={(e) => setService(e.target.value)}
          className={selectCls}
          aria-label="Service"
        >
          <option value="all">All services</option>
          {platformConfig.services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="h-4 w-4 accent-[#DA693D]"
          />
          Verified only
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(e) => setAvailableOnly(e.target.checked)}
            className="h-4 w-4 accent-[#DA693D]"
          />
          Available this week
        </label>
      </div>

      <p className="mt-4 text-sm text-navy/60">
        {results.length} installer{results.length === 1 ? "" : "s"}
      </p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        {results.map((i) => (
          <InstallerCard key={i.id} installer={i} canBook={canBook} />
        ))}
        {results.length === 0 && (
          <p className="rounded-xl bg-card p-6 text-sm text-navy/70 ring-1 ring-navy/5">
            No installers match those filters yet. Try widening the town or
            service — the network is just getting started.
          </p>
        )}
      </div>
    </div>
  );
}
