import { redirect } from "next/navigation";
import OrderFlow, {
  type OrderFlowInitial,
  type OrderHistoryEntry,
} from "@/components/OrderFlow";
import { getCurrentRole, roleHome } from "@/lib/auth";
import {
  getAgentInstallerHistory,
  getJobDetail,
  getMarketplaceInstallers,
} from "@/lib/data";
import { splitComposedNotes } from "@/lib/quickOrder";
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
 * dashboard — and the installer suggestions read live
 * installer_profiles plus the agent's own booking history (the
 * "Your installers" section, v2.9). An empty database means
 * open-board only, never fake installers.
 *
 * ?removalOf=<job id> (one-tap install → removal): when the id names
 * one of the agent's OWN completed installations, the flow opens as a
 * removal draft pre-filled from that job — same property, sign and
 * placement notes, same installer by default. Anything else (not the
 * agent's job, not an install, not completed, RLS hides it) simply
 * opens the plain flow.
 *
 * ?riderOf=<job id> (Signs currently out → Add a rider): the same
 * copy-over with the service flipped to riders.
 *
 * ?riderOf=<job id>&rider=sold (the Sold screen → Add the SOLD
 * rider): the rider copy-over with the Sold rider preselected in
 * the equipment.
 */
export default async function OrderPage({
  searchParams,
}: {
  searchParams: Promise<{
    removalOf?: string;
    riderOf?: string;
    rider?: string;
    q?: string;
  }>;
}) {
  const params0 = await searchParams;
  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <OrderFlow
          installers={seedInstallers}
          live={false}
          initialQuickText={params0.q}
        />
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
  const picker = live ? installers : [];

  // "Your installers" (v2.9): this agent's booking history joined
  // onto the live listings, most-booked first. History rows whose
  // installer no longer has a listing drop out silently.
  const historyRows = live ? await getAgentInstallerHistory() : [];
  const listingsById = new Map(picker.map((i) => [i.id, i]));
  const history: OrderHistoryEntry[] = historyRows.flatMap((h) => {
    const listing = listingsById.get(h.installerId);
    return listing ? [{ installer: listing, bookings: h.bookings }] : [];
  });

  let initial: OrderFlowInitial | undefined;
  const { removalOf, riderOf, rider } = await searchParams;
  const sourceId = removalOf ?? riderOf;
  if (sourceId) {
    const source = await getJobDetail(sourceId);
    if (
      source &&
      source.isAgent &&
      source.service === "installation" &&
      source.status === "completed"
    ) {
      const { notes, equipment } = splitComposedNotes(source.notes);
      const installerId =
        source.installerId &&
        picker.some((i) => i.id === source.installerId)
          ? source.installerId
          : "open";
      const sourceJobLabel = `the install at ${source.address}, ${source.city}`;
      initial = removalOf
        ? {
            service: "removal",
            address: source.address,
            city: source.city,
            zip: source.zip ?? undefined,
            notes,
            equipment:
              equipment.length > 0 ? equipment : ["Vinyl post", "Sign panel"],
            installerId,
            sourceJobId: source.id,
            sourceJobLabel,
            sourceKind: "removal",
            // Bundle redemption: a bundled install whose included
            // removal hasn't been booked yet redeems at $0; once it
            // has, the draft prices at the normal removal rate.
            bundleCovered: source.bundle && !source.bundleRemovalBooked,
            bundleUsed: source.bundle && source.bundleRemovalBooked,
          }
        : {
            service: "riders",
            address: source.address,
            city: source.city,
            zip: source.zip ?? undefined,
            notes,
            equipment:
              rider === "sold"
                ? [
                    ...new Set([
                      ...(equipment.length > 0
                        ? equipment
                        : ["Sign panel"]),
                      "Sold rider",
                    ]),
                  ]
                : equipment.length > 0
                  ? equipment
                  : ["Sign panel"],
            installerId,
            sourceJobId: source.id,
            sourceJobLabel,
            sourceKind: "rider",
          };
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <OrderFlow
        installers={picker}
        live
        initial={initial}
        history={history}
        initialQuickText={params0.q}
      />
    </div>
  );
}
