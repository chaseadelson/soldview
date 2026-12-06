import MarketplaceClient from "@/components/MarketplaceClient";
import { getCurrentRole } from "@/lib/auth";
import { getMarketplaceInstallers } from "@/lib/data";

/**
 * /marketplace — installer directory.
 *
 * Live path: with Supabase configured and a session present, listings come
 * from installer_profiles + profiles + review aggregates (see lib/data.ts).
 * The draft RLS is authenticated-only, so anonymous visitors — and demo
 * mode — get the lib/seed.ts listings, still labelled as demo data.
 *
 * Booking CTAs on the cards are agent-only (Chase's rule, 2026-12-06):
 * a signed-in installer or admin browsing the directory sees the
 * listings without any Book button. Signed-out visitors and agents
 * (and demo mode, where getCurrentRole is null) keep them.
 */
export default async function MarketplacePage() {
  const { installers, live } = await getMarketplaceInstallers();
  const role = await getCurrentRole();
  const canBook = role === null || role === "agent";
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <MarketplaceClient installers={installers} live={live} canBook={canBook} />
    </div>
  );
}
