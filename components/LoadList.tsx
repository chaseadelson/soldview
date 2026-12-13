/**
 * Morning load list card for the routes page (agent experience
 * round 2). Server-rendered from the day's stops + the installer's
 * asset records. Works at the equipment-type level — jobs name types,
 * not specific assets — and the card says so. v3.0 styling: white
 * card, sand rows, and the exceptions in the mocks' pale-gold strip.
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
      className="mt-4 rounded-[20px] bg-card p-5 shadow-sm ring-1 ring-line"
    >
      <h3 className="flex items-center gap-2.5 font-display text-lg font-semibold">
        <Truck className="h-5.5 w-5.5 text-accent-dark" aria-hidden />
        Morning load list
      </h3>
      <p className="mt-1 text-sm text-forest/75">{list.brief}</p>
      <p className="mt-0.5 text-xs text-forest/50">
        Checked by equipment type against your inventory — jobs list
        types, not specific posts.
      </p>

      {list.loads.length > 0 && (
        <ul className="mt-3 space-y-2">
          {list.loads.map(({ stop, needs }) => (
            <li
              key={stop.id}
              className="flex flex-wrap items-baseline gap-x-2 rounded-xl bg-sand px-3 py-2 text-sm"
            >
              <span className="font-semibold">
                {stop.address}, {stop.city}
              </span>
              <span className="text-forest/55">
                {serviceLabel(stop.service)}
              </span>
              <span className="ml-auto flex flex-wrap gap-1.5">
                {needs.length === 0 ? (
                  <span className="font-medium text-gold-dark">
                    no equipment listed
                  </span>
                ) : (
                  needs.map((n) => (
                    <span
                      key={n}
                      className="rounded-full bg-card px-2 py-0.5 text-xs font-medium ring-1 ring-line"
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
        <p className="mt-3 flex items-start gap-2 text-sm text-forest/75">
          <PackageOpen
            className="mt-0.5 h-4 w-4 shrink-0 text-accent-dark"
            aria-hidden
          />
          Coming back today:{" "}
          {list.returns.map((s) => `${s.address}, ${s.city}`).join("; ")} —
          scan each post at pickup to return it to storage.
        </p>
      )}

      {list.exceptions.length > 0 ? (
        <div className="mt-3 rounded-xl bg-gold px-3.5 py-3 text-gold-dark">
          <p className="flex items-center gap-2 text-sm font-bold">
            <AlertTriangle className="h-4 w-4" aria-hidden /> Check before
            you roll
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm font-medium">
            {list.exceptions.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-3 flex items-center gap-2 text-sm font-medium text-accent-dark">
          <PackageCheck className="h-4 w-4" aria-hidden /> Everything on
          today&apos;s list is in storage and ready to load.
        </p>
      )}
    </section>
  );
}
