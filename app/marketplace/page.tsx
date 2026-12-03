import MarketplaceClient from "@/components/MarketplaceClient";
import { getMarketplaceInstallers } from "@/lib/data";

/**
 * /marketplace — installer directory.
 *
 * Live path: with Supabase configured and a session present, listings come
 * from installer_profiles + profiles + review aggregates (see lib/data.ts).
 * The draft RLS is authenticated-only, so anonymous visitors — and demo
 * mode — get the lib/seed.ts listings, still labelled as demo data.
 */
export default async function MarketplacePage() {
  const { installers, live } = await getMarketplaceInstallers();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <MarketplaceClient installers={installers} live={live} />
    </div>
  );
}
