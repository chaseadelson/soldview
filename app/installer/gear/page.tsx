import { ArrowUpRight, Signpost } from "lucide-react";
import DashboardShell from "@/components/DashboardShell";
import { requireRole } from "@/lib/auth";
import { formatCents } from "@/lib/config";
import { GEAR_GROUPS, GEAR_TOTAL_CENTS } from "@/lib/gear";
import { installerNav } from "@/lib/nav";

/**
 * /installer/gear — the gear-up list (owner's build, Jan 1, 2027):
 * installers buy their own posts and gear, so this page makes it
 * one tap — the exact items from the pricing research, what each
 * costs, why it's on the list, and a buy link to the live listing.
 * Encouragement is honest math, not promises: a post pays for
 * itself in the first couple of jobs, and gear is what lets an
 * installer say yes to install work at all.
 */
export default async function InstallerGearPage() {
  await requireRole("installer");

  return (
    <DashboardShell
      title="Gear up"
      subtitle="Your posts and gear are your business — here's exactly what to buy."
      nav={installerNav}
      active="Inventory"
    >
      <section className="rounded-[20px] bg-forest p-5 text-cream shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Signpost className="h-5 w-5" aria-hidden /> No post, no install job
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-cream/85">
          A post runs about $105 and pays for itself in the first couple of
          jobs — then it earns for years. Everything below is the full
          starter list, about {formatCents(GEAR_TOTAL_CENTS)} all-in. Buy it,
          then track it under Inventory so nothing gets lost.
        </p>
      </section>

      {GEAR_GROUPS.map((group) => (
        <section key={group.title} className="mt-7">
          <h2 className="font-display text-lg font-semibold">{group.title}</h2>
          <ul className="mt-3 space-y-3">
            {group.items.map((item) => (
              <li
                key={item.name}
                className="rounded-[20px] bg-card p-4 shadow-sm ring-1 ring-line"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold">{item.name}</p>
                  <span className="shrink-0 rounded-full bg-sage-pale px-2.5 py-1 text-xs font-semibold text-forest">
                    {item.qtyLabel}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-forest/70">
                  {item.why}
                </p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-sm">
                    <span className="font-semibold">
                      {formatCents(item.unitPriceCents * item.qty)}
                    </span>{" "}
                    <span className="text-forest/60">
                      · {item.store}
                      {item.priceNote ? ` · ${item.priceNote}` : ""}
                    </span>
                  </p>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-forest px-3.5 py-2 text-sm font-semibold text-cream transition hover:bg-forest/90"
                  >
                    Buy <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="mt-7 rounded-[20px] bg-card p-5 text-sm leading-relaxed text-forest/70 ring-1 ring-line">
        Total for the full list:{" "}
        <strong className="text-forest">{formatCents(GEAR_TOTAL_CENTS)}</strong>{" "}
        before tax and shipping. Prices checked Jan 1, 2027 — they move, and
        the Buy buttons land on the live listings. Sign panels and name riders
        belong to the agent; lockboxes come from the MLS. Neither is yours to
        buy.
      </p>
    </DashboardShell>
  );
}
