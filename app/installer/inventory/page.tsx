import AssetScanner from "@/components/AssetScanner";
import DashboardShell from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import GearUpCard from "@/components/GearUpCard";
import InventoryManager from "@/components/InventoryManager";
import { requireRole } from "@/lib/auth";
import { getInstallerAssets, type InstallerAsset } from "@/lib/data";
import { installerNav } from "@/lib/nav";
import { seedAssets } from "@/lib/seed";
import { isSupabaseConfigured } from "@/lib/supabase/server";

/**
 * /installer/inventory — the installer's posts, panels and gear:
 * add assets, move them through the 7 asset states, retire them.
 * Movements are recorded to asset_movements by the manager component.
 */
export default async function InstallerInventoryPage() {
  await requireRole("installer");
  const demo = !isSupabaseConfigured();

  const assets: InstallerAsset[] = demo
    ? seedAssets.map((a, i) => ({
        id: `demo-${i}`,
        assetId: a.assetId,
        type: a.type,
        status: a.status,
        storageLocation: a.storageLocation,
        condition: a.condition,
      }))
    : ((await getInstallerAssets()) ?? []);

  return (
    <DashboardShell
      title="Inventory"
      subtitle="Your posts, panels and riders — where they are and what state they're in."
      nav={installerNav}
      active="Inventory"
    >
      {demo && (
        <div className="mb-4 flex items-center gap-2">
          <DemoBadge />
          <span className="text-xs text-forest/50">
            Sample inventory — controls activate with live data
          </span>
        </div>
      )}
      {!demo && (
        <div className="mb-4">
          <AssetScanner mode="inventory" refreshMode="reload" />
        </div>
      )}
      <GearUpCard />
      <div className="mt-7">
        <InventoryManager initialAssets={assets} demo={demo} />
      </div>
    </DashboardShell>
  );
}
