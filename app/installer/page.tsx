import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  Navigation,
  Star,
  Truck,
} from "lucide-react";
import AdvanceJobButton from "@/components/AdvanceJobButton";
import AvailabilityToggle from "@/components/AvailabilityToggle";
import { installerNav as NAV } from "@/lib/nav";
import DashboardShell, { StatTile } from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import GearUpCard from "@/components/GearUpCard";
import { requireRole } from "@/lib/auth";
import { formatCents, platformConfig } from "@/lib/config";
import {
  getInstallerDashboard,
  getInstallerRouteStops,
  getMarketTodayIso,
  marketGreeting,
  type InstallerDashboardData,
  type LiveJob,
  type RouteStop,
} from "@/lib/data";
import { buildDayLoadList } from "@/lib/loadList";
import { seedAssets, seedJobs } from "@/lib/seed";
import { isSupabaseConfigured } from "@/lib/supabase/server";


const statusLabel = (id: string) =>
  platformConfig.jobStatuses.find((s) => s.id === id)?.label ?? id;
const serviceLabel = (id: string) =>
  platformConfig.services.find((s) => s.id === id)?.label ?? id;

/**
 * /installer — installer home (v3.0, from the owner's mockups):
 * serif greeting, three stat tiles (Today / Pending / Est.), the
 * Mon–Sun week chart, the Next stop card and the morning load-list
 * summary — all from real data (lib/data.ts), with the existing
 * jobs / open-board / inventory sections below. Demo mode renders
 * the same layout from installer #1's labelled seed data.
 */
export default async function InstallerDashboard() {
  await requireRole("installer");
  if (!isSupabaseConfigured()) return <DemoInstallerDashboard />;
  const data = await getInstallerDashboard();
  if (!data) return <DemoInstallerDashboard />;
  const stops = (await getInstallerRouteStops()) ?? [];
  return <LiveInstallerDashboard data={data} stops={stops} />;
}

function JobRow({ job, showPrice }: { job: LiveJob; showPrice?: boolean }) {
  return (
    <li>
      <Link
        href={`/jobs/${job.id}`}
        className="flex items-start justify-between gap-3 rounded-[20px] bg-card p-4 shadow-sm ring-1 ring-line transition hover:ring-accent/50"
      >
        <div className="min-w-0">
          <p className="font-semibold">
            {job.address}
            {showPrice && job.priceCents != null
              ? ` — ${formatCents(job.priceCents)}`
              : ""}
          </p>
          <p className="text-sm text-forest/60">
            {job.city} · {serviceLabel(job.service)} · {job.scheduledDate}
            {job.partyLabel ? ` · ${job.partyLabel}` : ""}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-sage-pale px-2.5 py-1 text-xs font-semibold text-forest">
          {statusLabel(job.status)}
        </span>
      </Link>
    </li>
  );
}

/** Mon–Sun bar chart with real per-day counts; today darkest. */
function WeekChart({
  days,
}: {
  days: { label: string; count: number; isToday: boolean }[];
}) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <div className="flex items-end justify-between gap-2 px-1 pt-2">
      {days.map((d) => (
        <div key={d.label} className="flex flex-1 flex-col items-center gap-1.5">
          <span className="text-xs font-semibold text-forest/70">
            {d.count > 0 ? d.count : ""}
          </span>
          <div
            className={`w-full max-w-10 rounded-t-lg ${
              d.isToday ? "bg-forest" : d.count > 0 ? "bg-sage-mid" : "bg-sage"
            }`}
            style={{ height: `${Math.max(10, (d.count / max) * 56)}px` }}
          />
          <span
            className={`text-xs ${d.isToday ? "font-bold text-forest" : "text-forest/55"}`}
          >
            {d.label.slice(0, 3)}
          </span>
        </div>
      ))}
    </div>
  );
}

const navBtnCls =
  "inline-flex min-h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-forest px-5 py-3.5 font-semibold text-white shadow-sm transition hover:bg-forest-deep active:scale-[0.98]";
const enRouteBtnCls =
  "inline-flex min-h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-card px-5 py-3.5 font-semibold text-forest ring-1 ring-line transition hover:ring-accent active:scale-[0.98]";

function LiveInstallerDashboard({
  data,
  stops,
}: {
  data: InstallerDashboardData;
  stops: RouteStop[];
}) {
  const today = getMarketTodayIso();
  const todayStops = stops.filter((s) => s.scheduledDateIso === today);
  const load = buildDayLoadList(todayStops, data.assets);
  const next = data.nextStop;
  const nextMapsUrl = next
    ? `https://maps.apple.com/?daddr=${encodeURIComponent(
        `${next.job.address}, ${next.job.city}`,
      )}`
    : null;

  return (
    <DashboardShell
      title={marketGreeting(data.name)}
      subtitle="Today's jobs, your week, and your storefront at a glance."
      nav={NAV}
      active="Home"
    >
      <div className="grid grid-cols-3 gap-3">
        <StatTile label="Today" value={String(data.todaysJobs.length)} />
        <StatTile label="Pending" value={String(data.pendingAction)} />
        <StatTile label="Est." value={formatCents(data.todayEstCents)} />
      </div>

      <section className="mt-5 rounded-[20px] bg-card p-5 shadow-sm ring-1 ring-line">
        <h2 className="font-display text-lg font-semibold">This week</h2>
        <WeekChart days={data.weekChart} />
        <div className="mt-4 border-t border-line/70 pt-2">
          <AvailabilityToggle initialAvailable={data.available} />
        </div>
      </section>

      {next && nextMapsUrl ? (
        <section className="mt-5 overflow-hidden rounded-[20px] bg-card shadow-sm ring-1 ring-line">
          <div className="flex items-center justify-between bg-forest-deep px-5 py-3 text-white">
            <h2 className="font-display text-lg font-semibold">Next stop</h2>
            <span className="text-sm font-medium text-white/75">
              {next.dayIndex} of {next.dayCount}
            </span>
          </div>
          <div className="p-5">
            <p className="font-display text-[1.55rem] font-semibold leading-tight">
              {next.job.address}
            </p>
            <p className="mt-0.5 text-sm text-forest/60">
              {next.job.city} · {next.job.scheduledDate}
            </p>
            <p className="mt-3 inline-flex rounded-full bg-sage-pale px-3 py-1.5 text-sm font-medium text-forest">
              {serviceLabel(next.job.service)}
              {next.placementNote ? ` • ${next.placementNote}` : ""}
            </p>
            <div className="mt-4 flex gap-3">
              <a
                href={nextMapsUrl}
                target="_blank"
                rel="noreferrer"
                className={navBtnCls}
              >
                <Navigation className="h-4.5 w-4.5" aria-hidden /> Navigate
              </a>
              {next.job.status === "accepted" ||
              next.job.status === "scheduled" ? (
                <AdvanceJobButton
                  jobId={next.job.id}
                  to="en_route"
                  label="En route"
                  className={enRouteBtnCls}
                />
              ) : next.job.status === "en_route" ? (
                <AdvanceJobButton
                  jobId={next.job.id}
                  to="arrived"
                  label="I've arrived"
                  className={enRouteBtnCls}
                />
              ) : (
                <Link href={`/jobs/${next.job.id}`} className={enRouteBtnCls}>
                  Open job
                </Link>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="mt-5 rounded-[20px] bg-card p-5 shadow-sm ring-1 ring-line">
          <h2 className="font-display text-lg font-semibold">Next stop</h2>
          <p className="mt-1.5 text-sm text-forest/65">
            Nothing scheduled — when a job lands on your route, it shows
            up here with one-tap navigation.
          </p>
        </section>
      )}

      <Link
        href="/installer/routes"
        className="mt-5 block rounded-[20px] bg-card p-5 shadow-sm ring-1 ring-line transition hover:ring-accent/50"
      >
        <h2 className="flex items-center gap-2.5 font-display text-lg font-semibold">
          <Truck className="h-5.5 w-5.5 text-accent-dark" aria-hidden />
          Load list
        </h2>
        <p className="mt-1 text-sm text-forest/65">{load.brief}</p>
        {load.exceptions.length > 0 && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-gold px-3.5 py-2.5 text-sm font-medium text-gold-dark">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              {load.exceptions[0]}
              {load.exceptions.length > 1
                ? ` (+${load.exceptions.length - 1} more — see Routes)`
                : ""}
            </span>
          </p>
        )}
      </Link>

      <section className="mt-7">
        <h2 className="font-display text-lg font-semibold">Your jobs</h2>
        {data.assignedJobs.length === 0 ? (
          <p className="mt-3 rounded-[20px] bg-card p-6 text-sm text-forest/70 ring-1 ring-line">
            No jobs assigned yet — accepted jobs will show up here.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {data.assignedJobs.map((job) => (
              <JobRow key={job.id} job={job} showPrice />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-7">
        <h2 className="font-display text-lg font-semibold">Open requests</h2>
        {data.openRequests.length === 0 ? (
          <p className="mt-3 rounded-[20px] bg-card p-6 text-sm text-forest/70 ring-1 ring-line">
            No open requests right now — unassigned jobs from agents will
            appear here.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {data.openRequests.map((job) => (
              <JobRow key={job.id} job={job} showPrice />
            ))}
          </ul>
        )}
      </section>

      <GearUpCard />

      <section className="mt-7">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Star className="h-5 w-5 text-accent" aria-hidden /> Inventory snapshot
        </h2>
        {data.assets.length === 0 ? (
          <p className="mt-3 rounded-[20px] bg-card p-6 text-sm text-forest/70 ring-1 ring-line">
            No inventory tracked yet — assets you own will appear here.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line/70 rounded-[20px] bg-card shadow-sm ring-1 ring-line">
            {data.assets.map((a) => (
              <li
                key={a.assetId}
                className="flex items-center justify-between px-4 py-3 text-sm"
              >
                <span>
                  <span className="font-mono font-semibold">{a.assetId}</span>{" "}
                  · {a.type}
                </span>
                <span className="text-forest/60">
                  {a.status}
                  {a.storageLocation ? ` · ${a.storageLocation}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-forest/60">
          Coverage: {platformConfig.coverage.coreTowns.join(", ")}. Route
          planning batches the day&apos;s stops (batched coastal runs only —
          a 2.5-hour round trip for one job doesn&apos;t pay).
        </p>
      </section>
    </DashboardShell>
  );
}

function DemoInstallerDashboard() {
  const demoWeek = [
    { label: "Mon", count: 3, isToday: false },
    { label: "Tue", count: 4, isToday: false },
    { label: "Wed", count: 5, isToday: false },
    { label: "Thu", count: 6, isToday: true },
    { label: "Fri", count: 5, isToday: false },
    { label: "Sat", count: 4, isToday: false },
    { label: "Sun", count: 2, isToday: false },
  ];
  const next = seedJobs[0];
  return (
    <DashboardShell
      title={marketGreeting("Chase Adelson")}
      subtitle="Today's jobs, your week, and your storefront at a glance."
      nav={NAV}
      active="Home"
    >
      <div className="mb-4 flex items-center gap-2">
        <DemoBadge />
        <span className="text-xs text-forest/50">
          Dashboard shell — sample data, live wiring next
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <StatTile label="Today" value="2" />
        <StatTile label="Pending" value="1" />
        <StatTile label="Est." value={formatCents(37500)} />
      </div>

      <section className="mt-5 rounded-[20px] bg-card p-5 shadow-sm ring-1 ring-line">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <CalendarDays className="h-5 w-5 text-accent" aria-hidden /> This week
        </h2>
        <WeekChart days={demoWeek} />
        <label className="mt-4 flex items-center justify-between rounded-xl bg-sand px-4 py-3 ring-1 ring-line/60">
          <span className="text-sm font-medium">
            Accepting new jobs this week
          </span>
          <input
            type="checkbox"
            defaultChecked
            className="h-5 w-5 accent-[#1D4634]"
            aria-label="Accepting new jobs this week"
          />
        </label>
      </section>

      <section className="mt-5 overflow-hidden rounded-[20px] bg-card shadow-sm ring-1 ring-line">
        <div className="flex items-center justify-between bg-forest-deep px-5 py-3 text-white">
          <h2 className="font-display text-lg font-semibold">Next stop</h2>
          <span className="text-sm font-medium text-white/75">1 of 2</span>
        </div>
        <div className="p-5">
          <p className="font-display text-[1.55rem] font-semibold leading-tight">
            {next.address}
          </p>
          <p className="mt-0.5 text-sm text-forest/60">
            {next.city} · {next.scheduledDate}
          </p>
          <p className="mt-3 inline-flex rounded-full bg-sage-pale px-3 py-1.5 text-sm font-medium text-forest">
            {serviceLabel(next.service)} • Mulch bed
          </p>
          <div className="mt-4 flex gap-3">
            <span className={navBtnCls}>
              <Navigation className="h-4.5 w-4.5" aria-hidden /> Navigate
            </span>
            <span className={enRouteBtnCls}>En route</span>
          </div>
        </div>
      </section>

      <section className="mt-5 rounded-[20px] bg-card p-5 shadow-sm ring-1 ring-line">
        <h2 className="flex items-center gap-2.5 font-display text-lg font-semibold">
          <Truck className="h-5.5 w-5.5 text-accent-dark" aria-hidden />
          Load list
        </h2>
        <p className="mt-1 text-sm text-forest/65">
          3 posts • 2 riders — sample data
        </p>
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-gold px-3.5 py-2.5 text-sm font-medium text-gold-dark">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          Post 08 still in use
        </p>
      </section>

      <section className="mt-7">
        <h2 className="font-display text-lg font-semibold">Job board</h2>
        <ul className="mt-3 space-y-3">
          {seedJobs.map((job) => (
            <li
              key={job.id}
              className="flex items-center justify-between rounded-[20px] bg-card p-4 shadow-sm ring-1 ring-line"
            >
              <div>
                <p className="font-semibold">
                  {job.address} — {formatCents(job.priceCents)}
                </p>
                <p className="text-sm text-forest/60">
                  {job.city} · {serviceLabel(job.service)} · {job.scheduledDate}
                </p>
              </div>
              <span className="rounded-full bg-sage-pale px-2.5 py-1 text-xs font-semibold text-forest">
                {statusLabel(job.status)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <GearUpCard />

      <section className="mt-7">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Star className="h-5 w-5 text-accent" aria-hidden /> Inventory snapshot
        </h2>
        <ul className="mt-3 divide-y divide-line/70 rounded-[20px] bg-card shadow-sm ring-1 ring-line">
          {seedAssets.map((a) => (
            <li
              key={a.assetId}
              className="flex items-center justify-between px-4 py-3 text-sm"
            >
              <span>
                <span className="font-mono font-semibold">{a.assetId}</span> ·{" "}
                {a.type}
              </span>
              <span className="text-forest/60">
                {a.status} · {a.storageLocation}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-forest/60">
          Coverage: {platformConfig.coverage.coreTowns.join(", ")}. Route
          planning batches the day&apos;s stops (batched coastal runs only —
          a 2.5-hour round trip for one job doesn&apos;t pay).
        </p>
      </section>
    </DashboardShell>
  );
}
