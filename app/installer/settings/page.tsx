
import { installerNav as NAV } from "@/lib/nav";
import DashboardShell from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import InstallerSettingsForm from "@/components/InstallerSettingsForm";
import { requireRole } from "@/lib/auth";
import { getInstallerSettings } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";


/**
 * /installer/settings — storefront + account editing. Writes land on
 * installer_profiles / profiles (own rows, RLS-scoped) and the order
 * flow's installer suggestions reflect them immediately.
 */
export default async function InstallerSettingsPage() {
  await requireRole("installer");
  if (!isSupabaseConfigured()) {
    return (
      <DashboardShell
        title="Account"
        subtitle="Storefront and profile settings."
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
  const data = await getInstallerSettings();
  return (
    <DashboardShell
      title="Account"
      subtitle="Your storefront is your listing — keep it current."
      nav={NAV}
      active="Profile"
    >
      {data ? (
        <InstallerSettingsForm initial={data} />
      ) : (
        <p className="rounded-xl bg-card p-6 text-sm text-forest/70 ring-1 ring-forest/5">
          Your storefront profile couldn&apos;t be loaded. If you just
          signed up, confirm your email and log in again.
        </p>
      )}
    </DashboardShell>
  );
}
