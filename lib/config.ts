/**
 * lib/config.ts — single source of truth for platform configuration.
 *
 * These values MIRROR the `settings` table in the database
 * (see supabase/migrations). The database is authoritative in production;
 * this object is the typed, importable fallback the UI uses for pricing,
 * coverage and service definitions — including in demo mode, before any
 * database is connected.
 *
 * PRICING IS NOT FINAL. $29 agent / $49 installer are the agreed prototype
 * values from the plan. Do not treat them as locked pricing.
 */

export const platformConfig = {
  brand: {
    name: "Soldview",
    tagline: "We Post. You Sell.",
    primary: "#1D4634", // deep forest green (v3.0 theme)
    accent: "#5B7F5E", // mid green
    background: "#FAF7F0", // warm cream
    card: "#FFFFFF",
  },

  /** Mirrors settings keys: agent_price_cents, installer_price_cents,
   *  founding_discount_pct, per_job_fee_cents */
  pricing: {
    agentMonthlyCents: 2900,
    installerMonthlyCents: 4900,
    foundingDiscountPct: 20, // founding-member discount, applied at launch
    perJobFeeCents: 0, // $0 at launch — a surprise fee later kills trust
  },

  coverage: {
    launchMarket: "Orlando, FL",
    /** Core-7 launch towns (≤45 min one-way from Winter Garden). */
    coreTowns: [
      "Winter Garden",
      "Orlando",
      "Winter Park",
      "Altamonte Springs",
      "Lake Mary",
      "Sanford",
      "Deltona",
    ],
    /** Served on request / batched only — shown in the UI as such. */
    onRequestTowns: ["DeLand", "Orange City"],
    coastalOnRequest: [
      "Daytona Beach",
      "Port Orange",
      "Ormond Beach",
      "New Smyrna Beach",
    ],
  },

  /** Mirrors the jobs.service enum in the database. */
  services: [
    { id: "installation", label: "Installation", blurb: "Install a new sign" },
    { id: "removal", label: "Removal", blurb: "Collect an existing sign" },
    { id: "relocation", label: "Relocation", blurb: "Move an existing sign" },
    { id: "maintenance", label: "Maintenance", blurb: "Repair or replace" },
    { id: "riders", label: "Sign riders", blurb: "Add or remove riders" },
    { id: "open_house", label: "Open house", blurb: "Open house signage" },
    { id: "custom", label: "Custom service", blurb: "Request a custom job" },
  ] as const,

  /** Mirrors the jobs.status enum (11 states) in the database. */
  jobStatuses: [
    { id: "requested", label: "Requested" },
    { id: "awaiting_acceptance", label: "Awaiting acceptance" },
    { id: "accepted", label: "Accepted" },
    { id: "scheduled", label: "Scheduled" },
    { id: "en_route", label: "En route" },
    { id: "arrived", label: "Arrived" },
    { id: "in_progress", label: "In progress" },
    { id: "awaiting_photo_confirmation", label: "Awaiting photo confirmation" },
    { id: "completed", label: "Completed" },
    { id: "cancelled", label: "Cancelled" },
    { id: "disputed", label: "Disputed" },
  ] as const,

  /**
   * Platform default job prices (integer cents), used when the chosen
   * installer has not published a per-service price — live
   * installer_profiles rows carry services but no prices. These are
   * installer #1's (Chase / Soldview) real rates. Null = quoted on
   * acceptance.
   */
  jobPriceDefaults: {
    installation: 7500,
    removal: 4500,
    relocation: 5500,
    maintenance: null,
    riders: 2500,
    open_house: 3500,
    custom: null,
  } as Record<string, number | null>,

  /**
   * Installer #1's (Chase / Soldview) install + removal bundle, in
   * cents: one price covering the install AND its later removal
   * (Chase's stated example, 2026-12-06). This is the config fallback
   * for installer #1 only — every other installer's bundle comes from
   * their own storefront setting (installer_profiles.bundle_price_cents,
   * migration 20261206000006) and is never invented. Resolution logic:
   * lib/bundle.ts.
   */
  installerOneBundleCents: 7500,

  /** Mirrors the assets.status enum in the database. */
  assetStatuses: [
    "available",
    "reserved",
    "installed",
    "in_transit",
    "damaged",
    "missing",
    "retired",
  ] as const,
} as const;

export type ServiceId = (typeof platformConfig.services)[number]["id"];
export type JobStatusId = (typeof platformConfig.jobStatuses)[number]["id"];

/** Format integer cents as a dollar string, e.g. 4900 -> "$49". */
export function formatCents(cents: number): string {
  return cents % 100 === 0
    ? `$${cents / 100}`
    : `$${(cents / 100).toFixed(2)}`;
}

/** Price after the founding-member discount, in cents (rounded). */
export function foundingPriceCents(monthlyCents: number): number {
  const pct = platformConfig.pricing.foundingDiscountPct;
  return Math.round(monthlyCents * (1 - pct / 100));
}
