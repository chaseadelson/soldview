import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { agentNav as NAV } from "@/lib/nav";
import DashboardShell, { StatCard } from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import QuickOrderBox from "@/components/QuickOrderBox";
import SchematicMap from "@/components/SchematicMap";
import { projectPoints } from "@/lib/projection";
import SignsOutList from "@/components/SignsOutList";
import { requireRole } from "@/lib/auth";
import { formatCents, platformConfig } from "@/lib/config";
import {
  getAgentDashboard,
  getAgentSignsOut,
  marketGreeting,
  type AgentDashboardData,
  type LiveJob,
  type SignOut,
} from "@/lib/data";
import { geocodeAddresses } from "@/lib/geocode";
import { seedJobs } from "@/lib/seed";
import { isSupabaseConfigured } from "@/lib/supabase/server";


const statusLabel = (id: string) =>
  platformConfig.jobStatuses.find((s) => s.id === id)?.label ?? id;
const serviceLabel = (id: string) =>
  platformConfig.services.find((s) => s.id === id)?.label ?? id;

const ACTIVE_STATUSES = [
  "requested",
  "awaiting_acceptance",
  "accepted",
  "scheduled",
  "en_route",
  "arrived",
  "in_progress",
  "awaiting_photo_confirmation",
];

/**
 * /agent — agent home (v3.0, from the owner's mockups): serif
 * greeting, the one-sentence box up top, the Active order card with
 * its schematic mini-map, then Signs currently out and the job
 * list. Demo mode renders the same layout with labelled seed data.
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

/** The agent's most recent still-active job, with its mini-map pin
 *  projected from the geocoded address when that succeeds. */
async function ActiveOrderCard({ job }: { job: LiveJob }) {
  const full = `${job.address}, ${job.city}`;
  const geocoded = await geocodeAddresses([full]);
  const point = geocoded.get(full);
  const pins = point ? projectPoints([point]) : [];
  const unassigned = !job.partyLabel || job.partyLabel.startsWith("Open board");

  return (
    <section className="mt-6">
      <h2 className="font-display text-xl font-semibold">Active order</h2>
      <div className="mt-3 overflow-hidden rounded-[20px] bg-card shadow-sm ring-1 ring-line">
        <SchematicMap
          pins={pins}
          decorativePin={!point}
          className="h-44 rounded-none ring-0"
        />
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-[1.45rem] font-semibold leading-tight">
                {job.address}
              </p>
              <p className="mt-0.5 text-sm text-forest/60">
                {job.city} · {serviceLabel(job.service)} · {job.scheduledDate}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sage-pale px-3 py-1.5 text-[13px] font-semibold text-forest">
              ✓ {statusLabel(job.status)}
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            {unassigned ? (
              <p className="text-sm font-medium text-forest/60">
                Open board — awaiting an installer
              </p>
            ) : (
              <p className="flex items-center gap-2.5 text-sm">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-forest font-display text-sm font-semibold text-white">
                  {job.partyLabel!.charAt(0)}
                </span>
                <span>
                  <strong>{job.partyLabel}</strong>
                  <span className="text-forest/60"> • Your installer</span>
                </span>
              </p>
            )}
            <Link
              href={`/jobs/${job.id}`}
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-forest hover:text-accent-dark"
            >
              View job <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function LiveAgentDashboard({
  data,
  signsOut,
}: {
  data: AgentDashboardData;
  signsOut: SignOut[];
}) {
  const activeJob =
    data.jobs.find((j) => ACTIVE_STATUSES.includes(j.status)) ?? null;
  return (
    <DashboardShell
      title={marketGreeting(data.name)}
      subtitle="Manage your listings, installations and sign inventory."
      nav={NAV}
      active="Home"
    >
      <QuickOrderBox />

      {activeJob && <ActiveOrderCard job={activeJob} />}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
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

      <section className="mt-7">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">
            Signs currently out
          </h2>
          <Link
            href="/agent/signs"
            className="text-sm font-semibold text-accent-dark hover:underline"
          >
            See all
          </Link>
        </div>
        <SignsOutList signs={signsOut} />
      </section>

      <section className="mt-7">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Your jobs</h2>
          <Link href="/order" className="text-sm font-semibold text-accent-dark">
            New order
          </Link>
        </div>
        {data.jobs.length === 0 ? (
          <p className="mt-3 rounded-[20px] bg-card p-6 text-sm text-forest/70 ring-1 ring-line">
            No jobs yet — when you post an order it will show up here with
            its live status.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {data.jobs.map((job) => (
              <li key={job.id}>
                <Link
                  href={`/jobs/${job.id}`}
                  className="flex items-center justify-between rounded-[20px] bg-card p-4 shadow-sm ring-1 ring-line transition hover:ring-accent/50"
                >
                  <div>
                    <p className="font-semibold">{job.address}</p>
                    <p className="text-sm text-forest/60">
                      {job.city} · {serviceLabel(job.service)} · {job.scheduledDate}
                    </p>
                    <p className="text-sm text-forest/60">{job.partyLabel}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-sage-pale px-2.5 py-1 text-xs font-semibold text-forest">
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
  const demoActive = seedJobs[0];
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
      installedAtIso: null,
      removalBooked: false,
      soldAt: null,
      hasProofPhoto: false,
      photoUrl: null,
      bundle: false,
      bundleRemovalBooked: false,
    }));
  return (
    <DashboardShell
      title={marketGreeting(null)}
      subtitle="Manage your listings, installations and sign inventory."
      nav={NAV}
      active="Home"
    >
      <div className="mb-4 flex items-center gap-2">
        <DemoBadge />
        <span className="text-xs text-forest/50">
          Dashboard shell — sample data, live wiring next
        </span>
      </div>

      <QuickOrderBox />

      <section className="mt-6">
        <h2 className="font-display text-xl font-semibold">Active order</h2>
        <div className="mt-3 overflow-hidden rounded-[20px] bg-card shadow-sm ring-1 ring-line">
          <SchematicMap pins={[]} decorativePin className="h-44 rounded-none ring-0" />
          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-[1.45rem] font-semibold leading-tight">
                  {demoActive.address}
                </p>
                <p className="mt-0.5 text-sm text-forest/60">
                  {demoActive.city} · {serviceLabel(demoActive.service)} ·{" "}
                  {demoActive.scheduledDate}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sage-pale px-3 py-1.5 text-[13px] font-semibold text-forest">
                ✓ {statusLabel(demoActive.status)}
              </span>
            </div>
            <p className="mt-4 flex items-center gap-2.5 text-sm">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-forest font-display text-sm font-semibold text-white">
                S
              </span>
              <span>
                <strong>{demoActive.installerBusiness}</strong>
                <span className="text-forest/60"> • Your installer</span>
              </span>
            </p>
          </div>
        </div>
      </section>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Pending orders" value="2" />
        <StatCard
          label="Spent this month"
          value={formatCents(28500)}
          hint="Demo figure"
        />
        <StatCard label="Saved installers" value="3" />
        <StatCard label="Completed (demo)" value={String(active)} />
      </div>

      <section className="mt-7">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">
            Signs currently out
          </h2>
          <span className="text-sm text-forest/60">Sample data</span>
        </div>
        <SignsOutList signs={demoSignsOut} demo />
      </section>

      <section className="mt-7">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">
            Upcoming installations
          </h2>
          <Link href="/order" className="text-sm font-semibold text-accent-dark">
            New order
          </Link>
        </div>
        <ul className="mt-3 space-y-3">
          {seedJobs.map((job) => (
            <li
              key={job.id}
              className="flex items-center justify-between rounded-[20px] bg-card p-4 shadow-sm ring-1 ring-line"
            >
              <div>
                <p className="font-semibold">{job.address}</p>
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
    </DashboardShell>
  );
}
