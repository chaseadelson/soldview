import Link from "next/link";
import { redirect } from "next/navigation";
import { Star } from "lucide-react";
import Hero from "@/components/Hero";
import { formatCents } from "@/lib/config";
import { getCurrentRole, roleHome } from "@/lib/auth";
import { applyFoundingDiscount, getPricing, type Pricing } from "@/lib/data";
import { createServerClient } from "@/lib/supabase/server";

function buildPlans(pricing: Pricing) {
  return [
    {
      name: "Agent",
      monthlyCents: pricing.agentMonthlyCents,
      blurb: "For agents and brokerages booking sign work.",
      features: [
        "Matched with verified local installers",
        "Photo proof on every completed job",
        "Order history and receipts per listing",
        "Saved installers and repeat booking",
      ],
      cta: "Join as an agent",
    },
    {
      name: "Installer",
      monthlyCents: pricing.installerMonthlyCents,
      blurb: "For independent installers who want to get found.",
      features: [
        "A storefront profile that works for you",
        "Bookings from agents you don't know yet",
        "Availability, inventory and coverage tools",
        "A portable reputation — your reviews follow you",
      ],
      cta: "Join as an installer",
    },
  ];
}

export default async function LandingPage() {
  // Signed-in users never see this marketing page (v3.1, Chase
  // 2026-12-15): with a session and a profile role, `/` goes straight
  // to that role's dashboard — installer → /installer, agent →
  // /agent, admin → /admin — like signing into an app. Role
  // resolution is the same helper the /order gate uses
  // (lib/auth.ts getCurrentRole: profiles.role for the session user,
  // null in demo mode / signed out / no profiles row yet). A session
  // without a profiles row falls through and renders the landing
  // rather than looping (requireRole sends those users here).
  const role = await getCurrentRole();
  if (role) redirect(roleHome[role]);

  // Settings table when readable (signed-in sessions), config fallback
  // otherwise — see lib/data.ts getPricing.
  const pricing = await getPricing();
  const plans = buildPlans(pricing);
  // No subscription marketing for signed-in users (v2.9, Chase
  // 2026-12-12): once an account exists, the pricing section below
  // is hidden for every role. Plan/billing info lives in the agent
  // and installer settings pages instead. Logged-out visitors (and
  // demo mode, where there is no session) still see pricing. (v3.1:
  // role'd users are redirected above before ever reaching this, so
  // the gate now only bites for a session without a profiles row —
  // kept intact on purpose.)
  const supabase = await createServerClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  const signedIn = user != null;
  return (
    <div>
      {/* Hero — components/Hero.tsx (added 2026-12-18 at Chase's
          request). Its built-in 3-step row (Get matched / Watch it
          move / Photo proof) replaces the old "How it works" cards,
          which were removed so the steps appear exactly once. */}
      <Hero />

      {/* Pricing — values come from the settings table when readable,
          else lib/config.ts (which mirrors it). PROTOTYPE PRICING, not
          final. Hidden entirely for signed-in users (v2.9). */}
      {!signedIn && (
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-[1.65rem] font-semibold">Simple subscriptions</h2>
            <p className="mt-1 text-sm text-forest/70">
              Both sides subscribe. {formatCents(pricing.perJobFeeCents)} per-job
              fee at launch — the subscription has to earn its keep.
              Founding members save {pricing.foundingDiscountPct}% at launch.
            </p>
          </div>
          <span className="hidden shrink-0 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent-dark sm:block">
            Prototype pricing — not final
          </span>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className="rounded-[20px] bg-card p-6 shadow-sm ring-1 ring-line"
            >
              <h3 className="text-lg font-bold">{plan.name}</h3>
              <p className="text-sm text-forest/70">{plan.blurb}</p>
              <p className="mt-4">
                <span className="font-display text-4xl font-semibold">
                  {formatCents(
                    applyFoundingDiscount(
                      plan.monthlyCents,
                      pricing.foundingDiscountPct,
                    ),
                  )}
                </span>
                <span className="text-forest/60"> /mo founding price</span>{" "}
                <span className="text-sm text-forest/50 line-through">
                  {formatCents(plan.monthlyCents)}
                </span>
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Star
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                      aria-hidden
                    />
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className="mt-6 inline-block rounded-md bg-forest px-4 py-2.5 font-semibold text-white hover:bg-forest-light"
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>
      )}
    </div>
  );
}
