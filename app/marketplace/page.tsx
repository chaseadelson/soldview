import { seedInstallers } from "@/lib/seed";
import MarketplaceClient from "@/components/MarketplaceClient";

/**
 * /marketplace — installer directory.
 *
 * Currently renders lib/seed.ts demo profiles. When Supabase is connected,
 * this becomes a server query over installer_profiles joined with profiles
 * and review aggregates (see the migration), with the same filter UI.
 */
export default function MarketplacePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <MarketplaceClient installers={seedInstallers} />
    </div>
  );
}
