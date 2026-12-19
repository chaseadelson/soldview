import { agentNav as NAV } from "@/lib/nav";
import DashboardShell from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import SchematicMap, { projectPoints } from "@/components/SchematicMap";
import SignsBoardSection from "@/components/SignsBoardSection";
import type { Sign, SignStatus } from "@/components/screens/SignsBoard";
import { requireRole } from "@/lib/auth";
import { getAgentSignsOut, type SignOut } from "@/lib/data";
import { geocodeAddresses } from "@/lib/geocode";
import { seedJobs } from "@/lib/seed";
import { isSupabaseConfigured } from "@/lib/supabase/server";

/**
 * /agent/signs — the agent's Signs tab: the Signs board
 * (components/screens/SignsBoard) over the signs-out data
 * (getAgentSignsOut, the same source the home section uses).
 *
 * Status per sign: sold once the agent has marked it (jobs.sold_at,
 * migration 20261219000007 — read tolerantly, so an unapplied
 * migration simply shows no sold signs), pending while a removal is
 * booked and still in flight, for_sale otherwise. The board's map is
 * the app's schematic map with the geocoded pins in the board's
 * status colors; a sign that can't be placed stays on the board,
 * unpinned.
 *
 * The board replaces the old map-explorer + list pairing: the
 * screen's own header and map band made the two-up layout a
 * duplicate, and its cards carry the follow-on actions (Mark as
 * sold, Rider, Remove) the list had.
 */

const STATUS_COLOR: Record<SignStatus, string> = {
  for_sale: "#1D4634",
  pending: "#B8862B",
  sold: "#C2562F",
};

function toBoardSign(s: SignOut): Sign {
  const status: SignStatus = s.soldAt
    ? "sold"
    : s.removalBooked
      ? "pending"
      : "for_sale";
  return {
    id: s.job.id,
    address: `${s.job.address}, ${s.job.city}`,
    status,
    installedAt: s.installedAtIso ?? s.job.scheduledDateIso ?? s.installedDate,
    detail:
      s.equipment.length > 0
        ? s.equipment.join(" + ")
        : s.bundle
          ? s.bundleRemovalBooked
            ? "Removal included · booked"
            : "Removal included"
          : undefined,
    riderHref: `/order?riderOf=${s.job.id}`,
    removeHref: `/order?removalOf=${s.job.id}`,
  };
}

export default async function AgentSignsPage() {
  await requireRole("agent");

  if (!isSupabaseConfigured()) {
    const demoSigns: SignOut[] = seedJobs
      .filter((j) => j.service === "installation" && j.status === "completed")
      .map((j) => ({
        job: {
          id: j.id,
          service: j.service,
          address: j.address,
          city: j.city,
          status: j.status,
          scheduledDate: j.scheduledDate,
          scheduledDateIso: null,
          priceCents: j.priceCents,
          partyLabel: j.installerBusiness,
        },
        installerId: null,
        equipment: ["Vinyl post", "Sign panel"],
        placementNotes: null,
        installedDate: j.scheduledDate,
        installedAtIso: null,
        removalBooked: false,
        soldAt: null,
        hasProofPhoto: false,
        photoUrl: null,
        bundle: false,
        bundleRemovalBooked: false,
      }));
    return (
      <DashboardShell
        title="Signs"
        subtitle="Every sign you have in the ground right now."
        nav={NAV}
        active="Signs"
      >
        <div className="mb-4 flex items-center gap-2">
          <DemoBadge />
          <span className="text-xs text-forest/50">
            Sample data — the board fills in with live signs once
            accounts are connected.
          </span>
        </div>
        <SignsBoardSection signs={demoSigns.map(toBoardSign)} demo />
      </DashboardShell>
    );
  }

  const signs = (await getAgentSignsOut()) ?? [];
  const boardSigns = signs.map(toBoardSign);

  // The board's map: the schematic map with the signs' geocoded pins
  // in status colors. Unplaceable signs stay on the board, unpinned.
  const addresses = signs.map((s) => `${s.job.address}, ${s.job.city}`);
  const geocoded = await geocodeAddresses(addresses);
  const mappable = boardSigns
    .map((sign, i) => ({ sign, point: geocoded.get(addresses[i]) ?? null }))
    .filter((x) => x.point != null);
  const projected = projectPoints(mappable.map((x) => x.point!));
  const pins = mappable.map((x, i) => ({
    ...projected[i],
    color: STATUS_COLOR[x.sign.status],
  }));

  return (
    <DashboardShell
      title="Signs"
      subtitle="Every sign you have in the ground right now."
      nav={NAV}
      active="Signs"
    >
      <SignsBoardSection
        signs={boardSigns}
        map={
          pins.length > 0 ? (
            <SchematicMap pins={pins} className="h-full w-full" />
          ) : undefined
        }
      />
      {pins.length > 0 && (
        <p className="mt-2.5 text-xs text-forest/50">
          Schematic map — pin positions are approximate, not to scale.
          {mappable.length < boardSigns.length &&
            ` ${boardSigns.length - mappable.length} sign${boardSigns.length - mappable.length === 1 ? "" : "s"} couldn't be placed and ${boardSigns.length - mappable.length === 1 ? "is" : "are"} on the board below.`}
        </p>
      )}
    </DashboardShell>
  );
}
