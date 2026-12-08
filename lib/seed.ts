/**
 * lib/seed.ts — DEMO / SEED DATA.
 *
 * Everything in this file is illustrative demo content used while the app
 * runs without a connected Supabase database (demo mode). Pages that render
 * this data label it visibly as demo data.
 *
 * Installer #1 is Chase Adelson / Taresic himself, with his real business
 * facts ($75 install / $65 promo, core-7 coverage) because that profile is
 * the launch profile. The other four installers are fictional seed profiles
 * standing in for the Orlando installers who will be invited in Phase 2 —
 * they are NOT real people and must never be presented as such.
 */

import type { JobStatusId, ServiceId } from "./config";

export interface SeedServicePrice {
  service: ServiceId;
  /** Null when no price is published (live installer_profiles rows carry
   *  services but no per-service prices — the card shows "Price on request"). */
  priceCents: number | null;
  note?: string;
}

export interface SeedInstaller {
  id: string;
  ownerName: string;
  businessName: string;
  baseTown: string;
  coverageTowns: string[];
  verified: boolean;
  rating: number;
  reviewCount: number;
  jobsCompleted: number;
  /** Typical first response, e.g. "~1 hr". Null = not known yet (live rows). */
  responseTime: string | null;
  /** 0–100. Null = not computed yet (live rows) — the card hides it. */
  onTimePct: number | null;
  serviceRadiusMiles: number;
  availableThisWeek: boolean;
  services: SeedServicePrice[];
  /**
   * The installer's optional install + removal bundle price (cents):
   * one price covering an installation and its later removal. Null /
   * unset = no bundle offered. In live mode this comes from
   * installer_profiles.bundle_price_cents (migration 20261206000006);
   * installer #1 (Chase) leaves it unset here and resolves to the
   * config fallback instead (lib/config installerOneBundleCents).
   * Resolution: lib/bundle.ts resolveBundlePriceCents.
   */
  bundlePriceCents?: number | null;
  inventorySummary: string;
}

export const seedInstallers: SeedInstaller[] = [
  {
    id: "installer-chase-adelson",
    ownerName: "Chase Adelson",
    businessName: "Soldview",
    baseTown: "Winter Garden",
    coverageTowns: [
      "Winter Garden",
      "Orlando",
      "Winter Park",
      "Altamonte Springs",
      "Lake Mary",
      "Sanford",
      "Deltona",
    ],
    verified: true,
    rating: 5.0,
    reviewCount: 0, // real profile — reviews arrive with real platform jobs
    jobsCompleted: 0,
    responseTime: "~1 hr",
    onTimePct: 100,
    serviceRadiusMiles: 45,
    availableThisWeek: true,
    services: [
      { service: "installation", priceCents: 7500 },
      { service: "installation", priceCents: 6500, note: "Promo" },
      { service: "removal", priceCents: 4500 },
      { service: "relocation", priceCents: 5500 },
      { service: "riders", priceCents: 2500 },
    ],
    inventorySummary: "Vinyl posts, panels, riders, storage available",
  },
  {
    id: "installer-demo-2",
    ownerName: "Demo Installer 2",
    businessName: "Orlando Sign Pros (demo)",
    baseTown: "Orlando",
    coverageTowns: ["Orlando", "Winter Park", "Altamonte Springs"],
    verified: true,
    rating: 4.8,
    reviewCount: 26,
    jobsCompleted: 132,
    responseTime: "~2 hrs",
    onTimePct: 97,
    serviceRadiusMiles: 30,
    availableThisWeek: true,
    services: [
      { service: "installation", priceCents: 8000 },
      { service: "removal", priceCents: 5000 },
    ],
    inventorySummary: "Posts and panels on hand",
  },
  {
    id: "installer-demo-3",
    ownerName: "Demo Installer 3",
    businessName: "Lake County Posts (demo)",
    baseTown: "Sanford",
    coverageTowns: ["Sanford", "Lake Mary", "Deltona", "DeLand"],
    verified: false,
    rating: 4.6,
    reviewCount: 11,
    jobsCompleted: 58,
    responseTime: "~4 hrs",
    onTimePct: 93,
    serviceRadiusMiles: 35,
    availableThisWeek: false,
    services: [
      { service: "installation", priceCents: 7000 },
      { service: "removal", priceCents: 4000 },
    ],
    inventorySummary: "Limited stock — posts only",
  },
  {
    id: "installer-demo-4",
    ownerName: "Demo Installer 4",
    businessName: "Winter Park Sign Co. (demo)",
    baseTown: "Winter Park",
    coverageTowns: ["Winter Park", "Orlando", "Altamonte Springs"],
    verified: true,
    rating: 4.9,
    reviewCount: 41,
    jobsCompleted: 210,
    responseTime: "~1 hr",
    onTimePct: 99,
    serviceRadiusMiles: 25,
    availableThisWeek: true,
    services: [
      { service: "installation", priceCents: 8500 },
      { service: "removal", priceCents: 5000 },
      { service: "open_house", priceCents: 3500 },
    ],
    inventorySummary: "Full inventory incl. open-house kits",
  },
  {
    id: "installer-demo-5",
    ownerName: "Demo Installer 5",
    businessName: "West Orange Signs (demo)",
    baseTown: "Winter Garden",
    coverageTowns: ["Winter Garden", "Orlando"],
    verified: false,
    rating: 4.4,
    reviewCount: 7,
    jobsCompleted: 23,
    responseTime: "Same day",
    onTimePct: 90,
    serviceRadiusMiles: 20,
    availableThisWeek: true,
    services: [
      { service: "installation", priceCents: 6900 },
      { service: "riders", priceCents: 2000 },
    ],
    inventorySummary: "Posts, riders",
  },
];

export interface SeedJob {
  id: string;
  service: ServiceId;
  address: string;
  city: string;
  status: JobStatusId;
  scheduledDate: string;
  priceCents: number;
  installerBusiness: string;
}

/** Demo jobs for the dashboard shells. */
export const seedJobs: SeedJob[] = [
  {
    id: "job-demo-1",
    service: "installation",
    address: "124 Magnolia Drive",
    city: "Winter Garden",
    status: "scheduled",
    scheduledDate: "Tomorrow",
    priceCents: 7500,
    installerBusiness: "Soldview",
  },
  {
    id: "job-demo-2",
    service: "removal",
    address: "88 Osceola Ave",
    city: "Orlando",
    status: "awaiting_acceptance",
    scheduledDate: "Fri",
    priceCents: 4500,
    installerBusiness: "Soldview",
  },
  {
    id: "job-demo-3",
    service: "installation",
    address: "1210 Park Lake St",
    city: "Winter Park",
    status: "completed",
    scheduledDate: "Yesterday",
    priceCents: 6500,
    installerBusiness: "Soldview",
  },
];

export interface SeedAsset {
  assetId: string;
  type: string;
  status: string;
  storageLocation: string;
  condition: string;
}

/** Demo assets for the inventory shell. */
export const seedAssets: SeedAsset[] = [
  { assetId: "TS-POST-001", type: "Vinyl post", status: "installed", storageLocation: "124 Magnolia Dr", condition: "Good" },
  { assetId: "TS-PNL-014", type: "Sign panel", status: "available", storageLocation: "Winter Garden storage", condition: "Good" },
  { assetId: "TS-RDR-032", type: "Rider — Sold", status: "reserved", storageLocation: "Winter Garden storage", condition: "Good" },
  { assetId: "TS-POST-007", type: "Vinyl post", status: "damaged", storageLocation: "Winter Garden storage", condition: "Cracked base" },
];

/** Feature flags mirrored from the feature_flags table (admin shell). */
export const seedFeatureFlags = [
  { key: "marketplace_open", enabled: false, description: "Public marketplace browse" },
  { key: "stripe_billing", enabled: false, description: "Stripe subscriptions (needs Chase's Stripe account)" },
  { key: "taresic_intelligence", enabled: false, description: "AI features — later phase, never ahead of core" },
  { key: "second_city", enabled: false, description: "Expansion beyond Orlando" },
];
