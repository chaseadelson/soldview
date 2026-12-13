import DashboardShell from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import JobListRow from "@/components/JobListRow";
import { agentNav } from "@/lib/nav";
import { requireRole } from "@/lib/auth";
import { getAgentJobs, type LiveJob } from "@/lib/data";
import { seedJobs } from "@/lib/seed";
import { isSupabaseConfigured } from "@/lib/supabase/server";

/**
 * /agent/orders — every job the agent has posted, grouped Active /
 * Completed / Cancelled. Rows link to /jobs/[id] for live status,
 * the proof photo, and Report-a-problem.
 */
export default async function AgentOrdersPage() {
  await requireRole("agent");

  if (!isSupabaseConfigured()) {
    return (
      <DashboardShell
        title="Orders"
        subtitle="Every job you've posted."
        nav={agentNav}
        active="Orders"
      >
        <div className="mb-4 flex items-center gap-2">
          <DemoBadge />
          <span className="text-xs text-forest/50">Sample orders</span>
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
                partyLabel: j.installerBusiness,
              }}
            />
          ))}
        </ul>
      </DashboardShell>
    );
  }

  const jobs = (await getAgentJobs()) ?? [];
  const groups: { title: string; jobs: LiveJob[]; empty: string }[] = [
    {
      title: "Active",
      jobs: jobs.filter(
        (j) => j.status !== "completed" && j.status !== "cancelled",
      ),
      empty: "No active orders — post a job and it will show up here.",
    },
    {
      title: "Completed",
      jobs: jobs.filter((j) => j.status === "completed"),
      empty: "No completed orders yet.",
    },
    {
      title: "Cancelled",
      jobs: jobs.filter((j) => j.status === "cancelled"),
      empty: "No cancelled orders.",
    },
  ];

  return (
    <DashboardShell
      title="Orders"
      subtitle="Every job you've posted."
      nav={agentNav}
      active="Orders"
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
                  <JobListRow
                    key={job.id}
                    job={job}
                    removalAction={
                      group.title === "Completed" &&
                      job.service === "installation"
                    }
                  />
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </DashboardShell>
  );
}
