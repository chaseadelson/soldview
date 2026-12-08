import Link from "next/link";
import {
  Home,
  Plus,
} from "lucide-react";
import { agentNav as NAV } from "@/lib/nav";
import DashboardShell, { StatCard } from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import SignsOutList from "@/components/SignsOutList";
import { requireRole } from "@/lib/auth";
import { formatCents, platformConfig } from "@/lib/config";
import {
  getAgentDashboard,
  getAgentSignsOut,
  type AgentDashboardData,
  type SignOut,
} from "@/lib/data";
import { seedJobs } from "@/lib/seed";
import { isSupabaseConfigured } from "@/lib/supabase/server";


const statusLabel = (id: string) =>
  platformConfig.jobStatuses.find((s) => s.id === id)?.label ?? id;

/**
 * /agent — agent dashboard (spec §3). Demo mode renders the shell with
 * seed data; with Supabase configured it renders the signed-in agent's
 * own jobs from `jobs` (stats derived from the same rows — see
 * lib/data.ts). "Saved installers" has no table yet, so the live view
 * shows an "Awaiting installer" count instead of inventing one.
 */
export default async function AgentDashboard() {
  await requireRole("agent");
  if (!isSupabaseConfigured()) return <DemoAgentDashboard />;
  const data = await getAgentDashboard();
  // Configured but no session/profile — requireRole normally redirects
  // first; fall back to the demo shell rather than rendering a broken page.
  if (!data) return <DemoAgentDashboard />;
  const signsOut = (await getAgentSignsOut()) ?? [];
  return <LiveAgentDashboard data={data} signsOut={signsOut} />;
}

function LiveAgentDashboard({
  data,
  signsOut,
}: {
  data: AgentDashboardData;
  signsOut: SignOut[];
}) {
  return (
    <DashboardShell
      title="Good afternoon"
      subtitle="Manage your listings, installations and sign inventory."
      nav={NAV}
      active="Home"
    >
      <section className="rounded-xl bg-navy p-5 text-white">
        <p className="text-sm font-medium text-white/70">Your operations</p>
        <div className="mt-3 grid grid-cols-3 gap-4">
          <div>
            <p className="text-3xl font-extrabold">{data.totalJobs}</p>
            <p className="text-sm text-white/70">Jobs posted</p>
          </div>
          <div>
            <p className="text-3xl font-extrabold">{data.inProgress}</p>
            <p className="text-sm text-white/70">In progress</p>
          </div>
          <div>
            <p className="text-3xl font-extrabold">{data.completed}</p>
            <p className="text-sm text-white/70">Completed</p>
          </div>
        </div>
        <Link
          href="/order"
          className="mt-5 flex items-center justify-center gap-2 rounded-md bg-accent px-4 py-3 font-semibold text-white hover:bg-accent-dark"
        >
          <Plus className="h-4 w-4" /> Create new order
        </Link>
      </section>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Pending orders" value={String(data.pendingOrders)} />
        <StatCard
          label="Spent this month"
          value={formatCents(data.spentThisMonthCents)}
          hint="Across your jobs created this month"
        />
        <StatCard
          label="Awaiting installer"
          value={String(data.awaitingInstaller)}
          hint="Open-board jobs"
        />
        <StatCard label="Completed" value={String(data.completed)} />
      </div>

      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Signs currently out</h2>
          <span className="text-sm text-navy/60">
            {signsOut.length} sign{signsOut.length === 1 ? "" : "s"} in the
            ground
          </span>
        </div>
        <SignsOutList signs={signsOut} />
      </section>

      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Your jobs</h2>
          <Link href="/order" className="text-sm font-semibold text-accent-dark">
            New order
          </Link>
        </div>
        {data.jobs.length === 0 ? (
          <p className="mt-3 rounded-xl bg-card p-6 text-sm text-navy/70 ring-1 ring-navy/5">
            No jobs yet — when you post an order it will show up here with
            its live status.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {data.jobs.map((job) => (
              <li key={job.id}>
                <Link
                  href={`/jobs/${job.id}`}
                  className="flex items-center justify-between rounded-xl bg-card p-4 shadow-sm ring-1 ring-navy/5 transition hover:ring-accent/40"
                >
                  <div>
                    <p className="font-semibold">{job.address}</p>
                    <p className="text-sm text-navy/60">
                      {job.city} · {statusLabel(job.service)} · {job.scheduledDate}
                    </p>
                    <p className="text-sm text-navy/60">{job.partyLabel}</p>
                  </div>
                  <span className="rounded-full bg-cream px-2.5 py-1 text-xs font-semibold text-navy/70 ring-1 ring-navy/10">
                    {statusLabel(job.status)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </DashboardShell>
  );
}

function DemoAgentDashboard() {
  const active = seedJobs.filter((j) => j.status === "completed").length;
  const demoSignsOut: SignOut[] = seedJobs
    .filter((j) => j.service === "installation" && j.status === "completed")
    .map((j) => ({
      job: {
        id: j.id,
        service: j.service,
        address: j.address,
        city: j.city,
        status: j.status,
        scheduledDate: j.scheduledDate,
        scheduledDateIso: null,
        priceCents: j.priceCents,
        partyLabel: j.installerBusiness,
      },
      installerId: null,
      equipment: ["Vinyl post", "Sign panel"],
      placementNotes: null,
      installedDate: j.scheduledDate,
      hasProofPhoto: false,
      bundle: false,
      bundleRemovalBooked: false,
    }));
  return (
    <DashboardShell
      title="Good afternoon"
      subtitle="Manage your listings, installations and sign inventory."
      nav={NAV}
      active="Home"
    >
      <div className="mb-4 flex items-center gap-2">
        <DemoBadge />
        <span className="text-xs text-navy/50">
          Dashboard shell — sample data, live wiring next
        </span>
      </div>

      <section className="rounded-xl bg-navy p-5 text-white">
        <p className="text-sm font-medium text-white/70">Your operations</p>
        <div className="mt-3 grid grid-cols-3 gap-4">
          <div>
            <p className="text-3xl font-extrabold">12</p>
            <p className="text-sm text-white/70">Active signs</p>
          </div>
          <div>
            <p className="text-3xl font-extrabold">3</p>
            <p className="text-sm text-white/70">Scheduled</p>
          </div>
          <div>
            <p className="text-3xl font-extrabold">2</p>
            <p className="text-sm text-white/70">Removals</p>
          </div>
        </div>
        <Link
          href="/order"
          className="mt-5 flex items-center justify-center gap-2 rounded-md bg-accent px-4 py-3 font-semibold text-white hover:bg-accent-dark"
        >
          <Plus className="h-4 w-4" /> Create new order
        </Link>
      </section>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Pending orders" value="2" />
        <StatCard
          label="Spent this month"
          value={formatCents(28500)}
          hint="Demo figure"
        />
        <StatCard label="Saved installers" value="3" />
        <StatCard label="Completed (demo)" value={String(active)} />
      </div>

      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Signs currently out</h2>
          <span className="text-sm text-navy/60">Sample data</span>
        </div>
        <SignsOutList signs={demoSignsOut} demo />
      </section>

      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Upcoming installations</h2>
          <Link href="/order" className="text-sm font-semibold text-accent-dark">
            New order
          </Link>
        </div>
        <ul className="mt-3 space-y-3">
          {seedJobs.map((job) => (
            <li
              key={job.id}
              className="flex items-center justify-between rounded-xl bg-card p-4 shadow-sm ring-1 ring-navy/5"
            >
              <div>
                <p className="font-semibold">{job.address}</p>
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

      <p className="mt-6 rounded-lg bg-card p-4 text-sm text-navy/60 ring-1 ring-navy/5">
        Coming with the live build: your interactive property map (Soldview
        Live), in-app messages, notifications, and your real sign inventory.
      </p>
    </DashboardShell>
  );
}
