
import AgentSettingsForm from "@/components/AgentSettingsForm";
import { agentNav as NAV } from "@/lib/nav";
import DashboardShell from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import { requireRole } from "@/lib/auth";
import { getAgentSettings } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";


/** /agent/settings — agent account basics (name, phone, brokerage…). */
export default async function AgentSettingsPage() {
  await requireRole("agent");
  if (!isSupabaseConfigured()) {
    return (
      <DashboardShell
        title="Account"
        subtitle="Your profile and brokerage details."
        nav={NAV}
        active="Account"
      >
        <div className="mb-4 flex items-center gap-2">
          <DemoBadge />
          <span className="text-xs text-navy/50">
            Settings need a connected database — demo mode has nothing to save to.
          </span>
        </div>
      </DashboardShell>
    );
  }
  const data = await getAgentSettings();
  return (
    <DashboardShell
      title="Account"
      subtitle="Your profile and brokerage details."
      nav={NAV}
      active="Account"
    >
      {data ? (
        <AgentSettingsForm initial={data} />
      ) : (
        <p className="rounded-xl bg-card p-6 text-sm text-navy/70 ring-1 ring-navy/5">
          Your profile couldn&apos;t be loaded. If you just signed up,
          confirm your email and log in again.
        </p>
      )}
    </DashboardShell>
  );
}
