import { redirect } from "next/navigation";
import OrderFlow from "@/components/OrderFlow";
import { getCurrentRole, roleHome } from "@/lib/auth";
import { getMarketplaceInstallers } from "@/lib/data";
import { seedInstallers } from "@/lib/seed";
import {
  createServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

/**
 * /order — the guided 5-step booking flow (spec §6).
 *
 * Demo mode: the flow runs on labelled seed installers and submits
 * nothing. Live mode: booking is an agent action — signed-out visitors
 * are routed to /login with a return path, other roles to their own
 * dashboard — and the installer picker reads live installer_profiles
 * (an empty database means open-board only, never fake installers).
 */
export default async function OrderPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <OrderFlow installers={seedInstallers} live={false} />
      </div>
    );
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!user) redirect("/login?next=/order");

  const role = await getCurrentRole();
  if (!role) redirect("/");
  if (role !== "agent") redirect(roleHome[role]);

  const { installers, live } = await getMarketplaceInstallers();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <OrderFlow installers={live ? installers : []} live />
    </div>
  );
}
