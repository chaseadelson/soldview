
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
        active="Profile"
      >
        <div className="mb-4 flex items-center gap-2">
          <DemoBadge />
          <span className="text-xs text-forest/50">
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
      active="Profile"
    >
      {data ? (
        <AgentSettingsForm initial={data} />
      ) : (
        <p className="rounded-xl bg-card p-6 text-sm text-forest/70 ring-1 ring-forest/5">
          Your profile couldn&apos;t be loaded. If you just signed up,
          confirm your email and log in again.
        </p>
      )}
    </DashboardShell>
  );
}
