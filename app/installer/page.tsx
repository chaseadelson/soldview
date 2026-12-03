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
import { seedAssets, seedJobs } from "@/lib/seed";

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
 * /installer — installer operations SHELL (spec §4), shown from the
 * perspective of installer #1 (Chase / Taresic). Live wiring — today's
 * jobs from `jobs`, earnings from completed jobs, availability controls
 * writing to installer_profiles — is the next build step.
 */
export default async function InstallerDashboard() {
  await requireRole("installer");
  return (
    <DashboardShell
      title="Installer — Taresic"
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
