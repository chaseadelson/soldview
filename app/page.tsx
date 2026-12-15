import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  Search,
  Star,
  UserPlus,
} from "lucide-react";
import { formatCents, platformConfig } from "@/lib/config";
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
      {/* Hero */}
      <section className="overflow-hidden bg-forest-deep text-white">
        {/* Masthead watermark — the serif wordmark, kept quiet so the
            headline still leads. */}
        <p
          aria-hidden
          className="select-none whitespace-nowrap px-2 pt-8 text-center font-display text-[clamp(4.5rem,15vw,10.5rem)] font-semibold leading-[0.82] tracking-[-0.02em] text-white/10"
        >
          {platformConfig.brand.name}
        </p>
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:pb-24">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sage-mid">
            Your real estate signage network
          </p>
          <h1 className="mt-4 max-w-2xl font-display text-4xl font-semibold leading-tight sm:text-5xl">
            We Post. <span className="text-sage-mid">You Sell.</span>
          </h1>
          <p className="mt-4 max-w-xl text-lg text-white/80">
            Soldview is the marketplace for real-estate sign work. Agents book
            in minutes — Soldview suggests the right local installer for the
            address — and get photo proof when the job is done. Installers get
            found — and get booked.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/order"
              className="inline-flex items-center gap-2 rounded-2xl bg-cream px-5 py-3 font-semibold text-forest-deep hover:bg-sand"
            >
              Book an installation <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/30 px-5 py-3 font-semibold hover:bg-white/10"
            >
              <UserPlus className="h-4 w-4" /> Join as an installer
            </Link>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="font-display text-[1.65rem] font-semibold">How it works</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: Search,
              title: "Get matched",
              text: "We suggest installers for your address — your regulars first, then the best fit nearby, with reviews and job photos.",
            },
            {
              icon: BadgeCheck,
              title: "Book in five steps",
              text: "Service, property, equipment, installer, done. Your installer accepts and you watch the status move in real time.",
            },
            {
              icon: Camera,
              title: "Photo proof, every time",
              text: "Every job closes with timestamped before-and-after photos and a digital proof-of-service receipt. No chasing, no guessing.",
            },
          ].map((s) => (
            <div
              key={s.title}
              className="rounded-[20px] bg-card p-5 shadow-sm ring-1 ring-line"
            >
              <s.icon className="h-6 w-6 text-accent" aria-hidden />
              <h3 className="mt-3 font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-forest/70">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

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
