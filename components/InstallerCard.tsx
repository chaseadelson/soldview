import Link from "next/link";
import { BadgeCheck, Clock, MapPin, Star, Timer } from "lucide-react";
import { resolveBundlePriceCents } from "@/lib/bundle";
import type { SeedInstaller } from "@/lib/seed";
import { formatCents, platformConfig } from "@/lib/config";

const serviceLabel = (id: string) =>
  platformConfig.services.find((s) => s.id === id)?.label ?? id;

/** One installer's marketplace card — a mini storefront. In production this
 *  renders a row from installer_profiles + profiles + reviews aggregates.
 *  The Book button renders only when `canBook` — booking is agent-only
 *  (Chase's rule, 2026-12-06), so installer/admin viewers never see it. */
export default function InstallerCard({
  installer,
  canBook = true,
}: {
  installer: SeedInstaller;
  canBook?: boolean;
}) {
  const installPrice = installer.services.find(
    (s) => s.service === "installation" && !s.note && s.priceCents != null,
  );
  const bundlePrice = resolveBundlePriceCents(installer);
  return (
    <article className="flex flex-col rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-1.5 font-bold">
            {installer.businessName}
            {installer.verified && (
              <BadgeCheck
                className="h-4 w-4 text-accent"
                aria-label="Verified installer"
              />
            )}
          </h3>
          <p className="text-sm text-navy/60">
            {installer.ownerName} · {installer.baseTown}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${
            installer.availableThisWeek
              ? "bg-emerald-100 text-emerald-800"
              : "bg-navy/10 text-navy/60"
          }`}
        >
          {installer.availableThisWeek ? "Available this week" : "Booked out"}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-navy/70">
        <span className="flex items-center gap-1">
          <Star className="h-4 w-4 text-accent" aria-hidden />
          {installer.reviewCount > 0
            ? `${installer.rating.toFixed(1)} (${installer.reviewCount})`
            : "No reviews yet"}
        </span>
        {installer.responseTime && (
          <span className="flex items-center gap-1">
            <Timer className="h-4 w-4" aria-hidden /> Responds{" "}
            {installer.responseTime}
          </span>
        )}
        {installer.onTimePct != null && (
          <span className="flex items-center gap-1">
            <Clock className="h-4 w-4" aria-hidden /> {installer.onTimePct}% on
            time
          </span>
        )}
      </div>

      <p className="mt-3 flex gap-1.5 text-sm text-navy/70">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        Covers {installer.coverageTowns.join(", ")} ·{" "}
        {installer.serviceRadiusMiles} mi radius
      </p>
      {installer.inventorySummary && (
        <p className="mt-1 text-sm text-navy/70">{installer.inventorySummary}</p>
      )}

      <ul className="mt-3 space-y-1 border-t border-navy/5 pt-3 text-sm">
        {installer.services.map((s, i) => (
          <li key={i} className="flex justify-between">
            <span>
              {serviceLabel(s.service)}
              {s.note && (
                <span className="ml-2 rounded bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-accent-dark">
                  {s.note}
                </span>
              )}
            </span>
            {s.priceCents != null ? (
              <span className="font-semibold">{formatCents(s.priceCents)}</span>
            ) : (
              <span className="text-navy/50">Price on request</span>
            )}
          </li>
        ))}
        {bundlePrice != null && (
          <li className="flex justify-between">
            <span>
              Install + Removal bundle
              <span className="ml-2 rounded bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-accent-dark">
                Removal included
              </span>
            </span>
            <span className="font-semibold">{formatCents(bundlePrice)}</span>
          </li>
        )}
      </ul>

      {canBook && (
        <Link
          href="/order"
          className="mt-4 rounded-md bg-navy px-4 py-2.5 text-center font-semibold text-white hover:bg-navy-light"
        >
          {installPrice?.priceCents != null
            ? `Book — install ${formatCents(installPrice.priceCents)}`
            : "Book this installer"}
        </Link>
      )}
    </article>
  );
}
