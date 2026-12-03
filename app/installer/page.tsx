import {
  Boxes,
  CalendarDays,
  ClipboardList,
  Home,
  Map,
  Star,
  User,
} from "lucide-react";
import DashboardShell, { StatCard } from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import { requireRole } from "@/lib/auth";
import { formatCents, platformConfig } from "@/lib/config";
import { getInstallerDashboard, type InstallerDashboardData, type LiveJob } from "@/lib/data";
import { seedAssets, seedJobs } from "@/lib/seed";
import { isSupabaseConfigured } from "@/lib/supabase/server";

const NAV = [
  { label: "Home", href: "/installer", icon: Home },
  { label: "Jobs", href: "/installer", icon: ClipboardList },
  { label: "Routes", href: "/installer", icon: Map },
  { label: "Inventory", href: "/installer", icon: Boxes },
  { label: "Account", href: "/installer", icon: User },
];

const statusLabel = (id: string) =>
  platformConfig.jobStatuses.find((s) => s.id === id)?.label ?? id;

/**
 * /installer — installer operations (spec §4). Demo mode renders the
 * shell from the perspective of installer #1 (Chase / Taresic); with
 * Supabase configured it renders the signed-in installer's own profile,
 * assigned jobs, open-board requests, reviews, earnings and inventory
 * (see lib/data.ts). The availability toggle reflects
 * installer_profiles.available; writing it back is a later step.
 */
export default async function InstallerDashboard() {
  await requireRole("installer");
  if (!isSupabaseConfigured()) return <DemoInstallerDashboard />;
  const data = await getInstallerDashboard();
  if (!data) return <DemoInstallerDashboard />;
  return <LiveInstallerDashboard data={data} />;
}

function JobRow({ job, showPrice }: { job: LiveJob; showPrice?: boolean }) {
  return (
    <li className="flex items-center justify-between rounded-xl bg-card p-4 shadow-sm ring-1 ring-navy/5">
      <div>
        <p className="font-semibold">
          {job.address}
          {showPrice && job.priceCents != null
            ? ` — ${formatCents(job.priceCents)}`
            : ""}
        </p>
        <p className="text-sm text-navy/60">
          {job.city} · {statusLabel(job.service)} · {job.scheduledDate}
          {job.partyLabel ? ` · ${job.partyLabel}` : ""}
        </p>
      </div>
      <span className="rounded-full bg-cream px-2.5 py-1 text-xs font-semibold text-navy/70 ring-1 ring-navy/10">
        {statusLabel(job.status)}
      </span>
    </li>
  );
}

function LiveInstallerDashboard({ data }: { data: InstallerDashboardData }) {
  return (
    <DashboardShell
      title={`Installer — ${data.businessName ?? "Your storefront"}`}
      subtitle="Today's jobs, your week, and your storefront at a glance."
      nav={NAV}
      active="Home"
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Today's jobs"
          value={String(data.todaysJobs.length)}
          hint={
            data.todaysJobs.length > 0
              ? data.todaysJobs.map((j) => statusLabel(j.service)).join(" · ")
              : "Nothing scheduled today"
          }
        />
        <StatCard
          label="Pending requests"
          value={String(data.pendingRequests)}
          hint="Open-board jobs awaiting an installer"
        />
        <StatCard
          label="Earnings (week)"
          value={formatCents(data.earningsWeekCents)}
          hint="Completed jobs, last 7 days"
        />
        <StatCard
          label="Rating"
          value={data.rating != null ? data.rating.toFixed(1) : "—"}
          hint={
            data.reviewCount > 0
              ? `${data.reviewCount} review${data.reviewCount === 1 ? "" : "s"}`
              : "Arrives with real reviews"
          }
        />
      </div>

      <section className="mt-6 rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5">
        <h2 className="flex items-center gap-2 font-bold">
          <CalendarDays className="h-5 w-5 text-accent" aria-hidden /> Next 7
          days
        </h2>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs">
          {data.weekStrip.map((d) => (
            <div
              key={d.label + String(d.isToday)}
              className={`rounded-md py-2 ${d.isToday ? "bg-accent/10 font-bold text-accent-dark" : "text-navy/60"}`}
            >
              {d.label}
              <span className="block text-sm font-semibold text-navy">
                {d.count > 0 ? `${d.count} job${d.count === 1 ? "" : "s"}` : "—"}
              </span>
            </div>
          ))}
        </div>
        <label className="mt-4 flex items-center justify-between rounded-lg bg-cream px-4 py-3 ring-1 ring-navy/5">
          <span className="text-sm font-medium">
            Accepting new jobs this week
          </span>
          <input
            type="checkbox"
            defaultChecked={data.available}
            className="h-5 w-5 accent-[#DA693D]"
            aria-label="Accepting new jobs this week"
          />
        </label>
      </section>

      <section className="mt-6">
        <h2 className="font-bold">Your jobs</h2>
        {data.assignedJobs.length === 0 ? (
          <p className="mt-3 rounded-xl bg-card p-6 text-sm text-navy/70 ring-1 ring-navy/5">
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

      <section className="mt-6">
        <h2 className="font-bold">Open requests</h2>
        {data.openRequests.length === 0 ? (
          <p className="mt-3 rounded-xl bg-card p-6 text-sm text-navy/70 ring-1 ring-navy/5">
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

      <section className="mt-6">
        <h2 className="flex items-center gap-2 font-bold">
          <Star className="h-5 w-5 text-accent" aria-hidden /> Inventory snapshot
        </h2>
        {data.assets.length === 0 ? (
          <p className="mt-3 rounded-xl bg-card p-6 text-sm text-navy/70 ring-1 ring-navy/5">
            No inventory tracked yet — assets you own will appear here.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-navy/5 rounded-xl bg-card shadow-sm ring-1 ring-navy/5">
            {data.assets.map((a) => (
              <li
                key={a.assetId}
                className="flex items-center justify-between px-4 py-3 text-sm"
              >
                <span>
                  <span className="font-mono font-semibold">{a.assetId}</span>{" "}
                  · {a.type}
                </span>
                <span className="text-navy/60">
                  {a.status}
                  {a.storageLocation ? ` · ${a.storageLocation}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-navy/60">
          Coverage: {platformConfig.coverage.coreTowns.join(", ")}. Route
          planning batches the day&apos;s stops (batched coastal runs only —
          a 2.5-hour round trip for one job doesn&apos;t pay).
        </p>
      </section>
    </DashboardShell>
  );
}

function DemoInstallerDashboard() {
  return (
    <DashboardShell
      title="Installer — Soldview"
      subtitle="Today's jobs, your week, and your storefront at a glance."
      nav={NAV}
      active="Home"
    >
      <div className="mb-4 flex items-center gap-2">
        <DemoBadge />
        <span className="text-xs text-navy/50">
          Dashboard shell — sample data, live wiring next
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Today's jobs" value="2" hint="1 install · 1 removal" />
        <StatCard
          label="Pending requests"
          value="1"
          hint="Awaiting your acceptance"
        />
        <StatCard
          label="Est. earnings (week)"
          value={formatCents(37500)}
          hint="Demo figure"
        />
        <StatCard label="Rating" value="—" hint="Arrives with real reviews" />
      </div>

      <section className="mt-6 rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5">
        <h2 className="flex items-center gap-2 font-bold">
          <CalendarDays className="h-5 w-5 text-accent" aria-hidden /> This week
        </h2>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs">
          {["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"].map((d, i) => (
            <div
              key={d}
              className={`rounded-md py-2 ${i === 3 ? "bg-accent/10 font-bold text-accent-dark" : "text-navy/60"}`}
            >
              {d}
              <span className="block text-sm font-semibold text-navy">
                {i === 3 ? "2 jobs" : i === 5 ? "1 job" : "—"}
              </span>
            </div>
          ))}
        </div>
        <label className="mt-4 flex items-center justify-between rounded-lg bg-cream px-4 py-3 ring-1 ring-navy/5">
          <span className="text-sm font-medium">
            Accepting new jobs this week
          </span>
          <input
            type="checkbox"
            defaultChecked
            className="h-5 w-5 accent-[#DA693D]"
            aria-label="Accepting new jobs this week"
          />
        </label>
      </section>

      <section className="mt-6">
        <h2 className="font-bold">Job board</h2>
        <ul className="mt-3 space-y-3">
          {seedJobs.map((job) => (
            <li
              key={job.id}
              className="flex items-center justify-between rounded-xl bg-card p-4 shadow-sm ring-1 ring-navy/5"
            >
              <div>
                <p className="font-semibold">
                  {job.address} — {formatCents(job.priceCents)}
                </p>
                <p className="text-sm text-navy/60">
                  {job.city} · {statusLabel(job.service)} · {job.scheduledDate}
                </p>
              </div>
              <span className="rounded-full bg-cream px-2.5 py-1 text-xs font-semibold text-navy/70 ring-1 ring-navy/10">
                {statusLabel(job.status)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6">
        <h2 className="flex items-center gap-2 font-bold">
          <Star className="h-5 w-5 text-accent" aria-hidden /> Inventory snapshot
        </h2>
        <ul className="mt-3 divide-y divide-navy/5 rounded-xl bg-card shadow-sm ring-1 ring-navy/5">
          {seedAssets.map((a) => (
            <li
              key={a.assetId}
              className="flex items-center justify-between px-4 py-3 text-sm"
            >
              <span>
                <span className="font-mono font-semibold">{a.assetId}</span> ·{" "}
                {a.type}
              </span>
              <span className="text-navy/60">
                {a.status} · {a.storageLocation}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-navy/60">
          Coverage: {platformConfig.coverage.coreTowns.join(", ")}. Route
          planning batches the day&apos;s stops (batched coastal runs only —
          a 2.5-hour round trip for one job doesn&apos;t pay).
        </p>
      </section>
    </DashboardShell>
  );
}
