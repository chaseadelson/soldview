/**
 * lib/data.ts — live data layer (server-side only).
 *
 * Every function here follows the same contract:
 *  - Supabase NOT configured (demo mode) → return null / the seed fallback,
 *    so pages render exactly the demo behaviour they always had.
 *  - Configured → run the real query through the cookie-bound SSR client
 *    (the signed-in user's RLS applies — nothing here uses the service role).
 *  - Configured but the query comes back empty (no session, or RLS returns
 *    no rows, or the tables are simply empty) → marketplace falls back to
 *    the labelled seed listings; dashboards return real zero/empty data so
 *    their empty states show instead of demo numbers.
 *
 * Known RLS limits of the draft policies (migration 20261202000001):
 *  - All reads are authenticated-only. Anonymous visitors get nothing back,
 *    which is why the public marketplace keeps its labelled demo listings
 *    until a session exists.
 *  - `jobs` visibility is parties + open board + admin, so aggregates built
 *    on jobs (e.g. an installer's completed-job count in the marketplace)
 *    reflect only the rows the signed-in viewer is allowed to see. Review
 *    aggregates are exact: reviews are readable by every signed-in user.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { platformConfig, type JobStatusId, type ServiceId } from "./config";
import { seedInstallers, type SeedInstaller } from "./seed";
import { createServerClient } from "./supabase/server";

// ── Pricing (settings table, config fallback) ───────────────────────────────

export interface Pricing {
  agentMonthlyCents: number;
  installerMonthlyCents: number;
  foundingDiscountPct: number;
  perJobFeeCents: number;
}

const CONFIG_PRICING: Pricing = { ...platformConfig.pricing };

const SETTINGS_KEYS = [
  "agent_price_cents",
  "installer_price_cents",
  "founding_discount_pct",
  "per_job_fee_cents",
] as const;

/**
 * Platform pricing: the `settings` table when it can be read (signed-in
 * users — the draft RLS makes settings authenticated-only, so anonymous
 * reads return nothing), lib/config.ts values otherwise.
 */
export async function getPricing(
  client?: SupabaseClient | null,
): Promise<Pricing> {
  const supabase = client ?? (await createServerClient());
  if (!supabase) return CONFIG_PRICING;
  const { data, error } = await supabase
    .from("settings")
    .select("key, value")
    .in("key", [...SETTINGS_KEYS]);
  if (error || !data || data.length === 0) return CONFIG_PRICING;

  const byKey = new Map<string, number>();
  for (const row of data as { key: string; value: unknown }[]) {
    const n =
      typeof row.value === "number" ? row.value : Number(row.value);
    if (Number.isFinite(n)) byKey.set(row.key, n);
  }
  return {
    agentMonthlyCents: byKey.get("agent_price_cents") ?? CONFIG_PRICING.agentMonthlyCents,
    installerMonthlyCents:
      byKey.get("installer_price_cents") ?? CONFIG_PRICING.installerMonthlyCents,
    foundingDiscountPct:
      byKey.get("founding_discount_pct") ?? CONFIG_PRICING.foundingDiscountPct,
    perJobFeeCents: byKey.get("per_job_fee_cents") ?? CONFIG_PRICING.perJobFeeCents,
  };
}

/** Price after a founding-member discount of `pct` percent, in cents. */
export function applyFoundingDiscount(monthlyCents: number, pct: number): number {
  return Math.round(monthlyCents * (1 - pct / 100));
}

// ── Shared job shape ────────────────────────────────────────────────────────

export interface LiveJob {
  id: string;
  service: ServiceId;
  address: string;
  city: string;
  status: JobStatusId;
  /** Pre-formatted for display, e.g. "Fri, Dec 5", or "Date TBD". */
  scheduledDate: string;
  /** Raw ISO date (yyyy-mm-dd) for grouping, or null. */
  scheduledDateIso: string | null;
  priceCents: number | null;
  /** The other party's display name (installer business / agent name). */
  partyLabel: string | null;
}

interface JobRow {
  id: string;
  agent_id: string;
  installer_id: string | null;
  service: ServiceId;
  address: string;
  city: string;
  status: JobStatusId;
  scheduled_date: string | null;
  price_cents: number | null;
  created_at: string;
  updated_at: string;
}

const JOB_COLUMNS =
  "id, agent_id, installer_id, service, address, city, status, scheduled_date, price_cents, created_at, updated_at";

function formatJobDate(iso: string | null): string {
  if (!iso) return "Date TBD";
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function toLiveJob(row: JobRow, partyLabel: string | null): LiveJob {
  return {
    id: row.id,
    service: row.service,
    address: row.address,
    city: row.city,
    status: row.status,
    scheduledDate: formatJobDate(row.scheduled_date),
    scheduledDateIso: row.scheduled_date,
    priceCents: row.price_cents,
    partyLabel,
  };
}

/** Business names for a set of installer profile ids (best effort). */
async function installerBusinessNames(
  supabase: SupabaseClient,
  ids: string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const { data } = await supabase
    .from("installer_profiles")
    .select("profile_id, business_name")
    .in("profile_id", ids);
  for (const row of (data ?? []) as { profile_id: string; business_name: string }[]) {
    map.set(row.profile_id, row.business_name);
  }
  return map;
}

/** Profile display names for a set of profile ids (best effort). */
async function profileNames(
  supabase: SupabaseClient,
  ids: string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const { data } = await supabase
    .from("profiles")
    .select("id, name")
    .in("id", ids);
  for (const row of (data ?? []) as { id: string; name: string }[]) {
    map.set(row.id, row.name);
  }
  return map;
}

async function currentUserId(supabase: SupabaseClient): Promise<string | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

/** Today as yyyy-mm-dd in the launch market's timezone. */
function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
  }).format(new Date());
}

// ── Marketplace ─────────────────────────────────────────────────────────────

interface InstallerProfileRow {
  profile_id: string;
  business_name: string;
  base_town: string | null;
  coverage_towns: string[];
  services: ServiceId[];
  verified: boolean;
  response_time_mins: number | null;
  on_time_pct: number | string | null;
  service_radius_miles: number | null;
  available: boolean;
  profiles: { name: string } | { name: string }[] | null;
}

function formatResponseTime(mins: number | null): string | null {
  if (mins == null) return null;
  if (mins < 60) return `~${mins} min`;
  const hrs = Math.round(mins / 60);
  return hrs <= 1 ? "~1 hr" : `~${hrs} hrs`;
}

/**
 * Marketplace listings. Live rows (installer_profiles + profiles + review
 * aggregates) whenever a signed-in session can read them; the labelled
 * seed listings otherwise — demo mode, signed out, or an empty database.
 * The `live` flag tells the UI whether the demo labeling applies.
 */
export async function getMarketplaceInstallers(): Promise<{
  installers: SeedInstaller[];
  live: boolean;
}> {
  const fallback = { installers: seedInstallers, live: false };
  const supabase = await createServerClient();
  if (!supabase) return fallback;
  if (!(await currentUserId(supabase))) return fallback;

  const { data, error } = await supabase
    .from("installer_profiles")
    .select(
      "profile_id, business_name, base_town, coverage_towns, services, verified, response_time_mins, on_time_pct, service_radius_miles, available, profiles(name)",
    )
    .order("business_name");
  if (error || !data || data.length === 0) return fallback;

  const rows = data as InstallerProfileRow[];
  const ids = rows.map((r) => r.profile_id);

  // Review aggregates are exact (reviews are readable by all signed-in
  // users). Completed-job counts are limited to jobs the viewer may see.
  const [{ data: reviewRows }, { data: completedRows }] = await Promise.all([
    supabase.from("reviews").select("installer_id, rating").in("installer_id", ids),
    supabase
      .from("jobs")
      .select("installer_id")
      .in("installer_id", ids)
      .eq("status", "completed"),
  ]);

  const ratingByInstaller = new Map<string, { sum: number; count: number }>();
  for (const r of (reviewRows ?? []) as { installer_id: string; rating: number }[]) {
    const agg = ratingByInstaller.get(r.installer_id) ?? { sum: 0, count: 0 };
    agg.sum += r.rating;
    agg.count += 1;
    ratingByInstaller.set(r.installer_id, agg);
  }
  const completedByInstaller = new Map<string, number>();
  for (const j of (completedRows ?? []) as { installer_id: string }[]) {
    completedByInstaller.set(
      j.installer_id,
      (completedByInstaller.get(j.installer_id) ?? 0) + 1,
    );
  }

  const installers: SeedInstaller[] = rows.map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    const agg = ratingByInstaller.get(row.profile_id);
    const pct =
      row.on_time_pct == null ? null : Number(row.on_time_pct);
    return {
      id: row.profile_id,
      ownerName: profile?.name ?? "",
      businessName: row.business_name,
      baseTown: row.base_town ?? row.coverage_towns[0] ?? "Orlando area",
      coverageTowns: row.coverage_towns,
      verified: row.verified,
      rating: agg ? agg.sum / agg.count : 0,
      reviewCount: agg?.count ?? 0,
      jobsCompleted: completedByInstaller.get(row.profile_id) ?? 0,
      responseTime: formatResponseTime(row.response_time_mins),
      onTimePct: pct != null && Number.isFinite(pct) ? pct : null,
      serviceRadiusMiles: row.service_radius_miles ?? 0,
      availableThisWeek: row.available,
      services: row.services.map((service) => ({ service, priceCents: null })),
      inventorySummary: "",
    };
  });

  return { installers, live: true };
}

// ── Agent dashboard ─────────────────────────────────────────────────────────

export interface AgentDashboardData {
  jobs: LiveJob[];
  totalJobs: number;
  inProgress: number;
  completed: number;
  pendingOrders: number;
  awaitingInstaller: number;
  spentThisMonthCents: number;
}

const ACTIVE_STATUSES: JobStatusId[] = [
  "accepted",
  "scheduled",
  "en_route",
  "arrived",
  "in_progress",
  "awaiting_photo_confirmation",
];

/**
 * The signed-in agent's own jobs and the stats derived from them.
 * Returns null only in demo mode; in live mode an empty result is real
 * data (all zeros), never seed numbers.
 */
export async function getAgentDashboard(): Promise<AgentDashboardData | null> {
  const supabase = await createServerClient();
  if (!supabase) return null;
  const userId = await currentUserId(supabase);
  if (!userId) return null;

  const { data } = await supabase
    .from("jobs")
    .select(JOB_COLUMNS)
    .eq("agent_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  const rows = (data ?? []) as JobRow[];

  const businessNames = await installerBusinessNames(
    supabase,
    [...new Set(rows.map((r) => r.installer_id).filter((x): x is string => !!x))],
  );

  const monthStart = `${todayIso().slice(0, 8)}01`;
  let spentThisMonthCents = 0;
  for (const r of rows) {
    if (r.status !== "cancelled" && r.created_at.slice(0, 10) >= monthStart) {
      spentThisMonthCents += r.price_cents ?? 0;
    }
  }

  return {
    jobs: rows
      .slice(0, 10)
      .map((r) =>
        toLiveJob(
          r,
          r.installer_id
            ? (businessNames.get(r.installer_id) ?? "Installer")
            : "Open board — awaiting an installer",
        ),
      ),
    totalJobs: rows.length,
    inProgress: rows.filter((r) => ACTIVE_STATUSES.includes(r.status)).length,
    completed: rows.filter((r) => r.status === "completed").length,
    pendingOrders: rows.filter(
      (r) => r.status === "requested" || r.status === "awaiting_acceptance",
    ).length,
    awaitingInstaller: rows.filter(
      (r) =>
        r.installer_id == null &&
        r.status !== "completed" &&
        r.status !== "cancelled",
    ).length,
    spentThisMonthCents,
  };
}

// ── Installer dashboard ─────────────────────────────────────────────────────

export interface InstallerDashboardData {
  businessName: string | null;
  available: boolean;
  todaysJobs: LiveJob[];
  assignedJobs: LiveJob[];
  openRequests: LiveJob[];
  pendingRequests: number;
  earningsWeekCents: number;
  rating: number | null;
  reviewCount: number;
  /** Next 7 days starting today: weekday label, job count, is-today flag. */
  weekStrip: { label: string; count: number; isToday: boolean }[];
  assets: {
    assetId: string;
    type: string;
    status: string;
    storageLocation: string | null;
    condition: string | null;
  }[];
}

/**
 * The signed-in installer's profile, their assigned jobs, the open board,
 * their reviews, earnings and inventory. Null only in demo mode.
 */
export async function getInstallerDashboard(): Promise<InstallerDashboardData | null> {
  const supabase = await createServerClient();
  if (!supabase) return null;
  const userId = await currentUserId(supabase);
  if (!userId) return null;

  const today = todayIso();
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();

  const [profileRes, assignedRes, openRes, reviewsRes, assetsRes] =
    await Promise.all([
      supabase
        .from("installer_profiles")
        .select("business_name, available")
        .eq("profile_id", userId)
        .maybeSingle(),
      supabase
        .from("jobs")
        .select(JOB_COLUMNS)
        .eq("installer_id", userId)
        .order("scheduled_date", { ascending: true, nullsFirst: false })
        .limit(50),
      supabase
        .from("jobs")
        .select(JOB_COLUMNS)
        .is("installer_id", null)
        .in("status", ["requested", "awaiting_acceptance"])
        .order("created_at", { ascending: false })
        .limit(20),
      supabase.from("reviews").select("rating").eq("installer_id", userId),
      supabase
        .from("assets")
        .select("asset_id, type, status, storage_location, condition")
        .eq("owner_id", userId)
        .order("asset_id")
        .limit(50),
    ]);

  const assigned = (assignedRes.data ?? []) as JobRow[];
  const open = (openRes.data ?? []) as JobRow[];
  const agentNames = await profileNames(supabase, [
    ...new Set([...assigned, ...open].map((r) => r.agent_id)),
  ]);
  const toJob = (r: JobRow) =>
    toLiveJob(r, agentNames.get(r.agent_id) ?? "Agent");

  const reviewRows = (reviewsRes.data ?? []) as { rating: number }[];
  const rating =
    reviewRows.length > 0
      ? reviewRows.reduce((s, r) => s + r.rating, 0) / reviewRows.length
      : null;

  const weekStrip = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${today}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    const iso = d.toISOString().slice(0, 10);
    return {
      label: d.toLocaleDateString("en-US", {
        weekday: "short",
        timeZone: "UTC",
      }),
      count: assigned.filter(
        (r) => r.scheduled_date === iso && r.status !== "cancelled",
      ).length,
      isToday: i === 0,
    };
  });

  const profile = profileRes.data as {
    business_name: string;
    available: boolean;
  } | null;

  return {
    businessName: profile?.business_name ?? null,
    available: profile?.available ?? true,
    todaysJobs: assigned
      .filter((r) => r.scheduled_date === today && r.status !== "cancelled")
      .map(toJob),
    assignedJobs: assigned
      .filter((r) => r.status !== "completed" && r.status !== "cancelled")
      .slice(0, 10)
      .map(toJob),
    openRequests: open.slice(0, 10).map(toJob),
    pendingRequests: open.length,
    earningsWeekCents: assigned
      .filter((r) => r.status === "completed" && r.updated_at >= weekAgo)
      .reduce((s, r) => s + (r.price_cents ?? 0), 0),
    rating,
    reviewCount: reviewRows.length,
    weekStrip,
    assets: (
      (assetsRes.data ?? []) as {
        asset_id: string;
        type: string;
        status: string;
        storage_location: string | null;
        condition: string | null;
      }[]
    ).map((a) => ({
      assetId: a.asset_id,
      type: a.type,
      status: a.status,
      storageLocation: a.storage_location,
      condition: a.condition,
    })),
  };
}

// ── Admin dashboard ─────────────────────────────────────────────────────────

export interface AdminDashboardData {
  installerCount: number;
  agentCount: number;
  pendingApprovals: number;
  openDisputes: number;
  subscriptionMrrCents: number;
  activeSubscriptions: number;
  installers: { businessName: string; baseTown: string | null; verified: boolean }[];
  flags: { key: string; enabled: boolean; description: string | null }[];
  pricing: Pricing;
}

/**
 * Platform-wide aggregates for the admin dashboard. Admin RLS (draft
 * policies) lets the admin role read across profiles, jobs and
 * subscriptions; every other role is redirected before this runs.
 * Null only in demo mode.
 */
export async function getAdminDashboard(): Promise<AdminDashboardData | null> {
  const supabase = await createServerClient();
  if (!supabase) return null;

  const [profilesRes, installersRes, disputesRes, subsRes, flagsRes, pricing] =
    await Promise.all([
      supabase.from("profiles").select("role"),
      supabase
        .from("installer_profiles")
        .select("business_name, base_town, verified")
        .order("business_name"),
      supabase
        .from("jobs")
        .select("id", { count: "exact", head: true })
        .eq("status", "disputed"),
      supabase
        .from("subscriptions")
        .select("plan, status")
        .in("status", ["active", "trialing"]),
      supabase
        .from("feature_flags")
        .select("key, enabled, description")
        .order("key"),
      getPricing(supabase),
    ]);

  const roles = (profilesRes.data ?? []) as { role: string }[];
  const installers = (installersRes.data ?? []) as {
    business_name: string;
    base_town: string | null;
    verified: boolean;
  }[];
  const subs = (subsRes.data ?? []) as { plan: string; status: string }[];

  return {
    installerCount: roles.filter((r) => r.role === "installer").length,
    agentCount: roles.filter((r) => r.role === "agent").length,
    pendingApprovals: installers.filter((i) => !i.verified).length,
    openDisputes: disputesRes.count ?? 0,
    subscriptionMrrCents: subs.reduce(
      (sum, s) =>
        sum +
        (s.plan === "installer"
          ? pricing.installerMonthlyCents
          : pricing.agentMonthlyCents),
      0,
    ),
    activeSubscriptions: subs.length,
    installers: installers.map((i) => ({
      businessName: i.business_name,
      baseTown: i.base_town,
      verified: i.verified,
    })),
    flags: (flagsRes.data ?? []) as {
      key: string;
      enabled: boolean;
      description: string | null;
    }[],
    pricing,
  };
}
