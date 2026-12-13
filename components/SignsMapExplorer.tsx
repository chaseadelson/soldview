"use client";

/**
 * The agent's signs map (v3.0, from the owner's mockups): a
 * schematic map with sign-post pins for every sign currently out,
 * a "Find a property" search that filters by address text, a
 * "+ New order" button, and a card for the tapped sign with its
 * Request removal action. Signs whose addresses couldn't be
 * geocoded simply don't get a pin — they stay in the list below
 * (the page renders SignsOutList under this explorer).
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import SchematicMap, { projectPoints } from "@/components/SchematicMap";
import type { GeoPoint } from "@/lib/geocode";

export interface ExplorerSign {
  id: string;
  address: string;
  city: string;
  installedDate: string;
  photoUrl: string | null;
  point: GeoPoint | null;
}

export default function SignsMapExplorer({
  signs,
}: {
  signs: ExplorerSign[];
}) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    signs[0]?.id ?? null,
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return signs;
    return signs.filter((s) =>
      `${s.address}, ${s.city}`.toLowerCase().includes(q),
    );
  }, [signs, query]);

  const mappable = filtered.filter((s) => s.point != null);
  const projected = projectPoints(mappable.map((s) => s.point!));
  const pins = mappable.map((s, i) => ({
    ...projected[i],
    selected: s.id === selectedId,
    onClick: () => setSelectedId(s.id),
  }));

  const selected =
    filtered.find((s) => s.id === selectedId) ?? filtered[0] ?? null;

  return (
    <div>
      <div className="flex gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[20px] bg-card px-4 py-3.5 shadow-sm ring-1 ring-line focus-within:ring-2 focus-within:ring-accent">
          <Search className="h-5 w-5 shrink-0 text-forest/40" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a property"
            aria-label="Find a property by address"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-forest outline-none placeholder:text-forest/40"
          />
        </div>
        <Link
          href="/order"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-[20px] bg-forest px-4 py-3.5 font-semibold text-white shadow-sm transition hover:bg-forest-deep active:scale-[0.98]"
        >
          <Plus className="h-5 w-5" aria-hidden />
          <span className="hidden sm:inline">New order</span>
        </Link>
      </div>

      <div className="relative mt-4">
        <SchematicMap pins={pins} className="h-80" />
        {selected && (
          <div className="mx-3 -mt-16 relative rounded-[20px] bg-card p-4 shadow-lg ring-1 ring-line sm:mx-5">
            <div className="flex items-center gap-3.5">
              {selected.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selected.photoUrl}
                  alt={`Proof photo for the sign at ${selected.address}`}
                  className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-1 ring-line"
                />
              ) : (
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-sand font-display text-lg font-semibold text-forest/50 ring-1 ring-line">
                  {selected.address.charAt(0)}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-[1.2rem] font-semibold leading-snug">
                  {selected.address}
                </p>
                <p className="text-sm text-forest/60">
                  {selected.city} · Installed {selected.installedDate}
                </p>
              </div>
            </div>
            <Link
              href={`/order?removalOf=${selected.id}`}
              className="mt-3.5 flex min-h-12 items-center justify-center rounded-2xl px-4 py-3 font-semibold text-forest ring-1 ring-forest/30 transition hover:bg-sand active:scale-[0.99]"
            >
              Request removal
            </Link>
          </div>
        )}
      </div>
      <p className="mt-2.5 text-xs text-forest/50">
        Schematic map — pin positions are approximate, not to scale.
        {mappable.length < filtered.length &&
          ` ${filtered.length - mappable.length} sign${filtered.length - mappable.length === 1 ? "" : "s"} couldn't be placed and ${filtered.length - mappable.length === 1 ? "is" : "are"} listed below.`}
      </p>
      {filtered.length === 0 && (
        <p className="mt-3 rounded-[20px] bg-card p-5 text-sm text-forest/70 ring-1 ring-line">
          No signs match “{query}”.
        </p>
      )}
    </div>
  );
}
