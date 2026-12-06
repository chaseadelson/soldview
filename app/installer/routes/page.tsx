import { ExternalLink, Navigation } from "lucide-react";
import DashboardShell from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import LoadList from "@/components/LoadList";
import { StatusChip, serviceLabel } from "@/components/JobListRow";
import { requireRole } from "@/lib/auth";
import {
  getInstallerAssets,
  getInstallerRouteStops,
  getMarketTodayIso,
  type RouteStop,
} from "@/lib/data";
import { installerNav } from "@/lib/nav";
import { isSupabaseConfigured } from "@/lib/supabase/server";

/**
 * /installer/routes — the day plan: scheduled jobs grouped by day,
 * overdue first, today next, then upcoming. Each stop opens in Apple
 * Maps (Chase is on iPhone); each day with 2+ stops gets a full-route
 * link chaining the stops.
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
          <span className="text-xs text-navy/50">
            Routes are built from live scheduled jobs — connect Supabase to
            see yours.
          </span>
        </div>
        <p className="rounded-xl bg-card p-6 text-sm text-navy/70 ring-1 ring-navy/5">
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
  const days = [...byDay.entries()].sort(([a], [b]) => (a < b ? -1 : 1));

  return (
    <DashboardShell
      title="Routes"
      subtitle="Your scheduled stops, day by day."
      nav={installerNav}
      active="Routes"
    >
      {days.length === 0 ? (
        <p className="rounded-xl bg-card p-6 text-sm text-navy/70 ring-1 ring-navy/5">
          No scheduled jobs yet — once jobs have dates, your day plan
          builds itself here.
        </p>
      ) : (
        <div className="space-y-8">
          {days.map(([iso, dayStops]) => (
            <section key={iso}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold">
                  {dayLabel(iso, today)}
                  {iso < today && (
                    <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-red-200">
                      Overdue
                    </span>
                  )}
                </h2>
                {dayStops.length > 1 && (
                  <a
                    href={dayRouteUrl(dayStops)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-12 items-center gap-1.5 rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-light"
                  >
                    <Navigation className="h-4 w-4" aria-hidden /> Open full
                    route ({dayStops.length} stops)
                  </a>
                )}
              </div>
              <ol className="mt-3 space-y-3">
                {dayStops.map((stop, i) => (
                  <li
                    key={stop.id}
                    className="rounded-xl bg-card p-4 shadow-sm ring-1 ring-navy/5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">
                          {i + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold">{stop.address}</p>
                          <p className="text-sm text-navy/60">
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
                      className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-1.5 rounded-md border border-navy/15 px-4 py-2.5 text-sm font-semibold hover:bg-navy/5 sm:w-auto"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden /> Open in
                      Maps
                    </a>
                  </li>
                ))}
              </ol>
              <LoadList stops={dayStops} assets={assets} />
            </section>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
