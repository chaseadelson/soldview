import {
  Boxes,
  ClipboardList,
  Home,
  Map,
  User,
} from "lucide-react";
import DashboardShell from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import InstallerSettingsForm from "@/components/InstallerSettingsForm";
import { requireRole } from "@/lib/auth";
import { getInstallerSettings } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";

const NAV = [
  { label: "Home", href: "/installer", icon: Home },
  { label: "Jobs", href: "/installer", icon: ClipboardList },
  { label: "Routes", href: "/installer", icon: Map },
  { label: "Inventory", href: "/installer", icon: Boxes },
  { label: "Account", href: "/installer/settings", icon: User },
];

/**
 * /installer/settings — storefront + account editing. Writes land on
 * installer_profiles / profiles (own rows, RLS-scoped) and the
 * marketplace reflects them immediately.
 */
export default async function InstallerSettingsPage() {
  await requireRole("installer");
  if (!isSupabaseConfigured()) {
    return (
      <DashboardShell
        title="Account"
        subtitle="Storefront and profile settings."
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
  const data = await getInstallerSettings();
  return (
    <DashboardShell
      title="Account"
      subtitle="Your storefront is your listing — keep it current."
      nav={NAV}
      active="Account"
    >
      {data ? (
        <InstallerSettingsForm initial={data} />
      ) : (
        <p className="rounded-xl bg-card p-6 text-sm text-navy/70 ring-1 ring-navy/5">
          Your storefront profile couldn&apos;t be loaded. If you just
          signed up, confirm your email and log in again.
        </p>
      )}
    </DashboardShell>
  );
}
