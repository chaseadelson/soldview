import { redirect } from "next/navigation";
import { getCurrentRole, roleHome } from "@/lib/auth";

/**
 * /marketplace — retired as a browsable installer directory (v2.9,
 * Chase 2026-12-12). Installer suggestions now live inside the order
 * flow, right after the property step: "Your installers" (the agent's
 * own booking history) and "Recommended for this address".
 *
 * This route only redirects:
 *  - agents → the order flow, where the suggestions live;
 *  - signed-out visitors and demo mode (role is null) → the order
 *    flow too (it routes signed-out visitors on to /login);
 *  - installers and admins → their own dashboards. Installer accounts
 *    never see a booking surface, and there is no directory left for
 *    anyone to browse.
 */
export default async function MarketplacePage() {
  const role = await getCurrentRole();
  if (role === "installer" || role === "admin") redirect(roleHome[role]);
  redirect("/order");
}
