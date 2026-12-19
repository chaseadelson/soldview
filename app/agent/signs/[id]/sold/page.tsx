import { notFound, redirect } from "next/navigation";
import SoldScreen from "@/components/screens/SoldScreen";
import { requireRole } from "@/lib/auth";
import { formatCents, platformConfig } from "@/lib/config";
import { getJobDetail, getMarketplaceInstallers } from "@/lib/data";
import {
  createServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

/**
 * /agent/signs/[id]/sold — the full-screen "Sold." moment
 * (components/screens/SoldScreen), reached right after the agent
 * marks a sign sold on the Signs board.
 *
 * Access: agent role (requireRole), the job must be the agent's own
 * installation, and it must actually be marked sold (jobs.sold_at,
 * migration 20261219000007 — read tolerantly; anything else routes
 * back to the board or 404s). The SOLD-rider card links into the
 * order flow as a rider draft on the same install with the Sold
 * rider preselected (/order?riderOf=<id>&rider=sold); its subtitle
 * names the sign's installer and the rider price (their published
 * riders rate, else the platform default). The seller-share and
 * auto-removal rows stay hidden — those features aren't built, and
 * the screen hides any row whose callback isn't passed.
 */
export default async function AgentSignSoldPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("agent");
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-xl px-5 py-10">
        <h1 className="font-display text-2xl font-semibold">Sold</h1>
        <p className="mt-3 rounded-3xl bg-card p-6 text-sm text-forest/70 ring-1 ring-forest/5">
          The Sold screen is live-data only — in demo mode there&apos;s
          no database behind it. Connect accounts and marking a sign
          sold on the Signs board lands here.
        </p>
      </div>
    );
  }

  const job = await getJobDetail(id);
  if (!job || !job.isAgent || job.service !== "installation") notFound();

  // Sold state — the same tolerant read the Signs board uses: an
  // unapplied migration (or a sign never marked) sends the agent
  // back to the board instead of celebrating early.
  const supabase = await createServerClient();
  const { data: soldRow, error: soldError } = (await supabase
    ?.from("jobs")
    .select("sold_at")
    .eq("id", id)
    .maybeSingle()) ?? { data: null, error: null };
  const soldAt = soldError
    ? null
    : ((soldRow as { sold_at: string | null } | null)?.sold_at ?? null);
  if (!soldAt) redirect("/agent/signs");

  // Rider price: the installer's published riders rate when there is
  // one, else the platform default — never invented.
  let riderPriceCents = platformConfig.jobPriceDefaults.riders ?? null;
  if (job.installerId) {
    const { installers } = await getMarketplaceInstallers();
    const listing = installers.find((i) => i.id === job.installerId);
    const published = listing?.services.find(
      (s) => s.service === "riders" && !s.note,
    )?.priceCents;
    if (published != null) riderPriceCents = published;
  }
  const riderSubtitle = [
    job.installerId ? "Same installer" : null,
    riderPriceCents != null ? formatCents(riderPriceCents) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <SoldScreen
      address={`${job.address}, ${job.city}`}
      closeHref="/agent/signs"
      rider={{
        href: `/order?riderOf=${job.id}&rider=sold`,
        subtitle: riderSubtitle || undefined,
      }}
    />
  );
}
