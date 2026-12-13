import DashboardShell from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import JobListRow from "@/components/JobListRow";
import { requireRole } from "@/lib/auth";
import {
  getInstallerJobs,
  getMarketTodayIso,
  isTerminalJobStatus,
  type LiveJob,
} from "@/lib/data";
import { installerNav } from "@/lib/nav";
import { seedJobs } from "@/lib/seed";
import { isSupabaseConfigured } from "@/lib/supabase/server";

/**
 * /installer/jobs — every job the installer can act on, grouped the
 * way the field day actually reads: Today (incl. overdue), Upcoming,
 * Open board, Past. Rows link to /jobs/[id].
 */
export default async function InstallerJobsPage() {
  await requireRole("installer");

  if (!isSupabaseConfigured()) {
    return (
      <DashboardShell
        title="Jobs"
        subtitle="All your jobs — today, upcoming, the open board, and history."
        nav={installerNav}
        active="Jobs"
      >
        <div className="mb-4 flex items-center gap-2">
          <DemoBadge />
          <span className="text-xs text-forest/50">Sample jobs</span>
        </div>
        <ul className="space-y-3">
          {seedJobs.map((j) => (
            <JobListRow
              key={j.id}
              job={{
                id: j.id,
                service: j.service,
                address: j.address,
                city: j.city,
                status: j.status,
                scheduledDate: j.scheduledDate,
                scheduledDateIso: null,
                priceCents: j.priceCents,
                partyLabel: null,
              }}
            />
          ))}
        </ul>
      </DashboardShell>
    );
  }

  const data = await getInstallerJobs();
  const today = getMarketTodayIso();
  const assigned = data?.assigned ?? [];
  const open = data?.open ?? [];

  const active = assigned.filter((j) => !isTerminalJobStatus(j.status));
  const todayJobs = active.filter(
    (j) => j.scheduledDateIso != null && j.scheduledDateIso <= today,
  );
  const upcoming = active.filter(
    (j) =>
      j.scheduledDateIso == null || j.scheduledDateIso > today,
  );
  const past = assigned.filter((j) => isTerminalJobStatus(j.status));

  const groups: { title: string; jobs: LiveJob[]; empty: string }[] = [
    {
      title: "Today",
      jobs: todayJobs,
      empty: "Nothing due today — overdue jobs would show here too.",
    },
    {
      title: "Upcoming",
      jobs: upcoming,
      empty: "No upcoming jobs yet.",
    },
    {
      title: "Open board",
      jobs: open,
      empty: "No open requests right now — unassigned jobs from agents land here.",
    },
    { title: "Past", jobs: past, empty: "No finished jobs yet." },
  ];

  return (
    <DashboardShell
      title="Jobs"
      subtitle="All your jobs — today, upcoming, the open board, and history."
      nav={installerNav}
      active="Jobs"
    >
      <div className="space-y-8">
        {groups.map((group) => (
          <section key={group.title}>
            <h2 className="font-bold">{group.title}</h2>
            {group.jobs.length === 0 ? (
              <p className="mt-3 rounded-xl bg-card p-5 text-sm text-forest/70 ring-1 ring-forest/5">
                {group.empty}
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {group.jobs.map((job) => (
                  <JobListRow key={job.id} job={job} />
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </DashboardShell>
  );
}
