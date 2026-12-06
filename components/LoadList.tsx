/**
 * Morning load list card for the routes page (agent experience
 * round 2). Server-rendered from the day's stops + the installer's
 * asset records. Works at the equipment-type level — jobs name types,
 * not specific assets — and the card says so.
 */

import { AlertTriangle, PackageCheck, PackageOpen, Truck } from "lucide-react";
import type { InstallerAsset, RouteStop } from "@/lib/data";
import { buildDayLoadList } from "@/lib/loadList";
import { serviceLabel } from "./JobListRow";

export default function LoadList({
  stops,
  assets,
}: {
  stops: RouteStop[];
  assets: InstallerAsset[];
}) {
  const list = buildDayLoadList(stops, assets);

  return (
    <section
      aria-label="Morning load list"
      className="mt-4 rounded-xl bg-navy p-4 text-white shadow-sm"
    >
      <h3 className="flex items-center gap-2 font-bold">
        <Truck className="h-5 w-5 text-accent" aria-hidden />
        Morning load list
      </h3>
      <p className="mt-1 text-sm text-white/80">{list.brief}</p>
      <p className="mt-0.5 text-xs text-white/50">
        Checked by equipment type against your inventory — jobs list
        types, not specific posts.
      </p>

      {list.loads.length > 0 && (
        <ul className="mt-3 space-y-2">
          {list.loads.map(({ stop, needs }) => (
            <li
              key={stop.id}
              className="flex flex-wrap items-baseline gap-x-2 rounded-lg bg-white/5 px-3 py-2 text-sm"
            >
              <span className="font-semibold">
                {stop.address}, {stop.city}
              </span>
              <span className="text-white/60">
                {serviceLabel(stop.service)}
              </span>
              <span className="ml-auto flex flex-wrap gap-1.5">
                {needs.length === 0 ? (
                  <span className="text-amber-300">no equipment listed</span>
                ) : (
                  needs.map((n) => (
                    <span
                      key={n}
                      className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-medium"
                    >
                      {n}
                    </span>
                  ))
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {list.returns.length > 0 && (
        <p className="mt-3 flex items-start gap-2 text-sm text-white/80">
          <PackageOpen
            className="mt-0.5 h-4 w-4 shrink-0 text-accent"
            aria-hidden
          />
          Coming back today:{" "}
          {list.returns.map((s) => `${s.address}, ${s.city}`).join("; ")} —
          scan each post at pickup to return it to storage.
        </p>
      )}

      {list.exceptions.length > 0 ? (
        <div className="mt-3 rounded-lg bg-amber-400/10 px-3 py-2.5 ring-1 ring-amber-300/30">
          <p className="flex items-center gap-2 text-sm font-bold text-amber-200">
            <AlertTriangle className="h-4 w-4" aria-hidden /> Check before
            you roll
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-amber-100/90">
            {list.exceptions.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-3 flex items-center gap-2 text-sm text-emerald-300">
          <PackageCheck className="h-4 w-4" aria-hidden /> Everything on
          today&apos;s list is in storage and ready to load.
        </p>
      )}
    </section>
  );
}
