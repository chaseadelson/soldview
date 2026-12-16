import Link from "next/link";
import { Navigation } from "lucide-react";
import AdvanceJobButton from "@/components/AdvanceJobButton";
import DashboardShell from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import LoadList from "@/components/LoadList";
import SchematicMap from "@/components/SchematicMap";
import { projectPoints } from "@/lib/projection";
import { StatusChip, serviceLabel } from "@/components/JobListRow";
import { requireRole } from "@/lib/auth";
import {
  getInstallerAssets,
  getInstallerRouteStops,
  getMarketTodayIso,
  type RouteStop,
} from "@/lib/data";
import { geocodeAddresses, type GeoPoint } from "@/lib/geocode";
import { installerNav } from "@/lib/nav";
import { planDayStops } from "@/lib/routeOptimize";
import { isSupabaseConfigured } from "@/lib/supabase/server";

/**
 * /installer/routes — the day plan: scheduled jobs grouped by day,
 * overdue first, today next, then upcoming.
 *
 * Navigation stage 1 (v2.8): each multi-stop day is reordered into an
 * efficient driving order (keyless geocoding + nearest-neighbor/2-opt
 * in lib/routeOptimize.ts) and labeled "Optimized order"; if any
 * address can't be geocoded the day keeps its scheduled order and is
 * labeled as such — no distances or ETAs are ever shown or invented.
 * Each stop gets a primary Navigate button (Apple Maps directions —
 * Chase is on iPhone) and each day a Start route link chaining the
 * stops in the planned order.
 */

function fullAddress(stop: RouteStop): string {
  return `${stop.address}, ${stop.city}${stop.zip ? ` ${stop.zip}` : ""}`;
}

function appleMapsUrl(stop: RouteStop): string {
  return `https://maps.apple.com/?daddr=${encodeURIComponent(fullAddress(stop))}`;
}

/** Multi-stop day route (Google Maps directions URL — opens the app
 *  or the mobile web route on iPhone; Apple Maps has no public
 *  multi-stop URL). Current location is the implicit start. */
function dayRouteUrl(stops: RouteStop[]): string {
  const addresses = stops.map(fullAddress);
  const destination = addresses[addresses.length - 1];
  const waypoints = addresses.slice(0, -1);
  const params = new URLSearchParams({
    api: "1",
    destination,
  });
  if (waypoints.length > 0) params.set("waypoints", waypoints.join("|"));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Bottom-sheet card over today's schematic route map (v3.0, from the
 * owner's mockups): the next unfinished stop with one-tap Navigate
 * and En route (the same advance_job action as the job page).
 */
function TodayNextStopCard({
  stop,
  index,
  total,
}: {
  stop: RouteStop;
  index: number;
  total: number;
}) {
  const btnCls =
    "inline-flex min-h-13 flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-3.5 font-semibold shadow-sm transition active:scale-[0.98]";
  return (
    <div className="relative z-10 mx-3 -mt-16 rounded-[20px] bg-card p-5 shadow-lg ring-1 ring-line sm:mx-5">
      <p className="text-sm font-medium text-forest/55">
        Stop {index + 1} of {total}
      </p>
      <p className="mt-1 font-display text-[1.5rem] font-semibold leading-tight">
        {stop.address}
      </p>
      <p className="mt-0.5 text-sm text-forest/60">
        {serviceLabel(stop.service)}
        {stop.placementNotes
          ? ` • ${stop.placementNotes}`
          : stop.partyLabel
            ? ` • ${stop.partyLabel}`
            : ""}
      </p>
      <div className="mt-4 flex gap-3">
        <a
          href={appleMapsUrl(stop)}
          target="_blank"
          rel="noreferrer"
          className={`${btnCls} bg-forest text-white hover:bg-forest-deep`}
        >
          <Navigation className="h-4.5 w-4.5" aria-hidden /> Navigate
        </a>
        {stop.status === "accepted" || stop.status === "scheduled" ? (
          <AdvanceJobButton
            jobId={stop.id}
            to="en_route"
            label="En route"
            className={`${btnCls} bg-card text-forest ring-1 ring-line hover:ring-accent`}
          />
        ) : stop.status === "en_route" ? (
          <AdvanceJobButton
            jobId={stop.id}
            to="arrived"
            label="I've arrived"
            className={`${btnCls} bg-card text-forest ring-1 ring-line hover:ring-accent`}
          />
        ) : (
          <Link
            href={`/jobs/${stop.id}`}
            className={`${btnCls} bg-card text-forest ring-1 ring-line hover:ring-accent`}
          >
            Open job
          </Link>
        )}
      </div>
    </div>
  );
}

function dayLabel(iso: string, today: string): string {
  const pretty = new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  if (iso === today) return `Today — ${pretty}`;
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  if (iso === tomorrow.toISOString().slice(0, 10)) return `Tomorrow — ${pretty}`;
  return pretty;
}

export default async function InstallerRoutesPage() {
  await requireRole("installer");

  if (!isSupabaseConfigured()) {
    return (
      <DashboardShell
        title="Routes"
        subtitle="Your scheduled stops, day by day."
        nav={installerNav}
        active="Routes"
      >
        <div className="mb-4 flex items-center gap-2">
          <DemoBadge />
          <span className="text-xs text-forest/50">
            Routes are built from live scheduled jobs — connect Supabase to
            see yours.
          </span>
        </div>
        <p className="rounded-xl bg-card p-6 text-sm text-forest/70 ring-1 ring-forest/5">
          No route to show in demo mode. Once jobs carry scheduled dates,
          they group here by day with a Maps link per stop.
        </p>
      </DashboardShell>
    );
  }

  const stops = (await getInstallerRouteStops()) ?? [];
  const assets = (await getInstallerAssets()) ?? [];
  const today = getMarketTodayIso();

  const byDay = new Map<string, RouteStop[]>();
  for (const stop of stops) {
    if (!stop.scheduledDateIso) continue;
    const list = byDay.get(stop.scheduledDateIso) ?? [];
    list.push(stop);
    byDay.set(stop.scheduledDateIso, list);
  }
  // Ascending by date puts overdue days first, then today, then future.
  const rawDays = [...byDay.entries()].sort(([a], [b]) => (a < b ? -1 : 1));

  // Navigation stage 1: geocode the addresses of multi-stop days once
  // (shared cache), then plan each day's order. Days whose addresses
  // don't all geocode stay in scheduled order — see planDayStops.
  // Today's stops are geocoded at any count: the v3.0 schematic route
  // map sits on top of today's plan (and only renders when EVERY stop
  // placed — no partial map, same honesty rule as the ordering).
  const addressesToGeocode = rawDays
    .filter(([iso, dayStops]) => dayStops.length > 1 || iso === today)
    .flatMap(([, dayStops]) => dayStops.map(fullAddress));
  const geocoded =
    addressesToGeocode.length > 0
      ? await geocodeAddresses(addressesToGeocode)
      : new Map<string, { lat: number; lon: number } | null>();
  const days = rawDays.map(([iso, dayStops]) => ({
    iso,
    plan: planDayStops(dayStops, fullAddress, geocoded),
  }));

  // v3.0 schematic route map for today: numbered pins in the planned
  // order + the route line through them — only when EVERY stop in
  // the day geocoded (no partial map; otherwise the list below is
  // the whole story, exactly as v2.8 left it).
  const todayPlan = days.find((d) => d.iso === today)?.plan ?? null;
  const todayPoints = todayPlan
    ? todayPlan.stops.map((s) => geocoded.get(fullAddress(s)))
    : [];
  const todayMapPins =
    todayPlan &&
    todayPlan.stops.length > 0 &&
    todayPoints.every((p) => p != null)
      ? projectPoints(todayPoints as GeoPoint[]).map((p, i) => ({
          ...p,
          label: String(i + 1),
        }))
      : null;
  const todayNextIdx = todayPlan
    ? todayPlan.stops.findIndex((s) => s.status !== "completed")
    : -1;

  return (
    <DashboardShell
      title="Routes"
      subtitle="Your scheduled stops, day by day."
      nav={installerNav}
      active="Routes"
    >
      {days.length === 0 ? (
        <p className="rounded-xl bg-card p-6 text-sm text-forest/70 ring-1 ring-forest/5">
          No scheduled jobs yet — once jobs have dates, your day plan
          builds itself here.
        </p>
      ) : (
        <div className="space-y-8">
          {days.map(({ iso, plan }) => (
            <section key={iso}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold">
                  {dayLabel(iso, today)}
                  {iso < today && (
                    <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-red-200">
                      Overdue
                    </span>
                  )}
                  {plan.stops.length > 1 &&
                    (plan.optimized ? (
                      <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        Optimized order
                      </span>
                    ) : (
                      <span className="ml-2 rounded-full bg-forest/5 px-2 py-0.5 text-xs font-semibold text-forest/60 ring-1 ring-forest/10">
                        Scheduled order
                      </span>
                    ))}
                </h2>
                {plan.stops.length > 1 && (
                  <a
                    href={dayRouteUrl(plan.stops)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-12 items-center gap-1.5 rounded-md bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-light"
                  >
                    <Navigation className="h-4 w-4" aria-hidden /> Start
                    route ({plan.stops.length} stops)
                  </a>
                )}
              </div>
              {plan.stops.length > 1 && (
                <p className="mt-1 text-xs text-forest/50">
                  {plan.optimized
                    ? "Stops reordered to cut driving between them. It's a suggested order — your schedule wins if a stop has to happen at a set time."
                    : "Stops are in scheduled order — we couldn't map every address, so nothing was reordered."}
                </p>
              )}
              {iso === today && todayMapPins && todayPlan && (
                <div className="relative mt-4">
                  <SchematicMap pins={todayMapPins} route className="h-72" />
                  {todayNextIdx >= 0 && (
                    <TodayNextStopCard
                      stop={todayPlan.stops[todayNextIdx]}
                      index={todayNextIdx}
                      total={todayPlan.stops.length}
                    />
                  )}
                  <p className="mt-2.5 text-xs text-forest/50">
                    Route preview — schematic, not to scale.
                  </p>
                </div>
              )}
              <ol className="mt-3 space-y-3">
                {plan.stops.map((stop, i) => (
                  <li
                    key={stop.id}
                    className="rounded-xl bg-card p-4 shadow-sm ring-1 ring-forest/5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest text-sm font-bold text-white">
                          {i + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold">{stop.address}</p>
                          <p className="text-sm text-forest/60">
                            {stop.city}
                            {stop.zip ? ` ${stop.zip}` : ""} ·{" "}
                            {serviceLabel(stop.service)}
                            {stop.partyLabel ? ` · ${stop.partyLabel}` : ""}
                          </p>
                        </div>
                      </div>
                      <StatusChip status={stop.status} />
                    </div>
                    <a
                      href={appleMapsUrl(stop)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-forest px-4 py-2.5 text-sm font-bold text-white hover:bg-forest-deep sm:w-auto"
                    >
                      <Navigation className="h-4 w-4" aria-hidden /> Navigate
                    </a>
                  </li>
                ))}
              </ol>
              <LoadList stops={plan.stops} assets={assets} />
            </section>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
