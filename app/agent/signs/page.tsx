import { agentNav as NAV } from "@/lib/nav";
import DashboardShell from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import SignsMapExplorer, {
  type ExplorerSign,
} from "@/components/SignsMapExplorer";
import SignsOutList from "@/components/SignsOutList";
import { requireRole } from "@/lib/auth";
import { getAgentSignsOut, type SignOut } from "@/lib/data";
import { geocodeAddresses } from "@/lib/geocode";
import { seedJobs } from "@/lib/seed";
import { isSupabaseConfigured } from "@/lib/supabase/server";

/**
 * /agent/signs — the agent's Signs tab (v3.0): the schematic map of
 * signs currently out (search + pins + per-sign card) over the full
 * signs-out list. Same data as the home section (getAgentSignsOut);
 * addresses are geocoded with the shared keyless helper and any sign
 * that can't be placed stays in the list, unpinned.
 */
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
            Sample data — the map fills in with live signs once accounts
            are connected.
          </span>
        </div>
        <SignsMapExplorer
          signs={demoSigns.map((s) => ({
            id: s.job.id,
            address: s.job.address,
            city: s.job.city,
            installedDate: s.installedDate,
            photoUrl: null,
            point: null,
          }))}
        />
        <section className="mt-7">
          <h2 className="font-display text-xl font-semibold">All signs out</h2>
          <SignsOutList signs={demoSigns} demo />
        </section>
      </DashboardShell>
    );
  }

  const signs = (await getAgentSignsOut()) ?? [];
  const addresses = signs.map((s) => `${s.job.address}, ${s.job.city}`);
  const geocoded = await geocodeAddresses(addresses);
  const explorerSigns: ExplorerSign[] = signs.map((s, i) => ({
    id: s.job.id,
    address: s.job.address,
    city: s.job.city,
    installedDate: s.installedDate,
    photoUrl: s.photoUrl,
    point: geocoded.get(addresses[i]) ?? null,
  }));

  return (
    <DashboardShell
      title="Signs"
      subtitle="Every sign you have in the ground right now."
      nav={NAV}
      active="Signs"
    >
      <SignsMapExplorer signs={explorerSigns} />
      <section className="mt-7">
        <h2 className="font-display text-xl font-semibold">All signs out</h2>
        <SignsOutList signs={signs} />
      </section>
    </DashboardShell>
  );
}
