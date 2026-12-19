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
import { noteLinksRemovalToInstall, notesShowBundle } from "./bundle";
import { platformConfig, type JobStatusId, type ServiceId } from "./config";
import { splitComposedNotes } from "./quickOrder";
import type { UserRole } from "./roles";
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

/**
 * Profile display names for a set of profile ids (best effort).
 *
 * Cross-user name reads go through the `public_profiles` view (id,
 * name, role — migration 20261202000004), because the hardened RLS
 * only lets a user read their own full `profiles` row. Until that
 * migration is applied the view doesn't exist, so this falls back to
 * the profiles table (readable by all signed-in users under the draft
 * policies). Either way it never touches email/phone.
 */
async function profileNames(
  supabase: SupabaseClient,
  ids: string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const fromView = await supabase
    .from("public_profiles")
    .select("id, name")
    .in("id", ids);
  const rows = fromView.error
    ? (
        await supabase.from("profiles").select("id, name").in("id", ids)
      ).data
    : fromView.data;
  for (const row of (rows ?? []) as { id: string; name: string }[]) {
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

/** Today's date (yyyy-mm-dd, launch-market timezone) for page grouping. */
export function getMarketTodayIso(): string {
  return todayIso();
}

/** First name from a profile display name ("Chase Adelson" → "Chase"). */
export function firstNameOf(name: string | null | undefined): string | null {
  const first = name?.trim().split(/\s+/)[0];
  return first ? first : null;
}

/**
 * Time-aware greeting for the v3.0 dashboard homes ("Morning, Chase"),
 * using the launch market's timezone. Falls back to a plain greeting
 * when the name isn't known — never invents one.
 */
export function marketGreeting(name: string | null | undefined): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
  );
  const part = hour < 12 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
  const first = firstNameOf(name);
  return first ? `${part}, ${first}` : part;
}

const TERMINAL_JOB_STATUSES: JobStatusId[] = [
  "completed",
  "cancelled",
  "disputed",
];

export function isTerminalJobStatus(status: JobStatusId): boolean {
  return TERMINAL_JOB_STATUSES.includes(status);
}

// ── Installer listings & order-flow suggestions ─────────────────────────────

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
}

function formatResponseTime(mins: number | null): string | null {
  if (mins == null) return null;
  if (mins < 60) return `~${mins} min`;
  const hrs = Math.round(mins / 60);
  return hrs <= 1 ? "~1 hr" : `~${hrs} hrs`;
}

/**
 * Installer listings. Live rows (installer_profiles + profiles + review
 * aggregates) whenever a signed-in session can read them; the labelled
 * seed listings otherwise — demo mode, signed out, or an empty database.
 * The `live` flag tells the UI whether the demo labeling applies.
 *
 * Since v2.9 there is no browsable marketplace page: these listings
 * power the order flow's installer suggestions ("Your installers" +
 * "Recommended for this address"), which only agents ever see.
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
      "profile_id, business_name, base_town, coverage_towns, services, verified, response_time_mins, on_time_pct, service_radius_miles, available",
    )
    .order("business_name");
  if (error || !data || data.length === 0) return fallback;

  const rows = data as InstallerProfileRow[];
  const ids = rows.map((r) => r.profile_id);

  // Bundle prices live in their own column (migration 20261206000006)
  // — read apart, like the AI photo-check columns, so a not-yet-applied
  // migration degrades to "no bundle offered" instead of breaking the
  // whole marketplace query.
  const bundleByInstaller = new Map<string, number>();
  const { data: bundleRows } = await supabase
    .from("installer_profiles")
    .select("profile_id, bundle_price_cents")
    .in("profile_id", ids);
  for (const r of (bundleRows ?? []) as {
    profile_id: string;
    bundle_price_cents: number | null;
  }[]) {
    if (r.bundle_price_cents != null) {
      bundleByInstaller.set(r.profile_id, r.bundle_price_cents);
    }
  }
  // Owner names come from public_profiles (see profileNames) — the
  // hardened profiles RLS no longer allows embedding the full row.
  const ownerNames = await profileNames(supabase, ids);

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
    const agg = ratingByInstaller.get(row.profile_id);
    const pct =
      row.on_time_pct == null ? null : Number(row.on_time_pct);
    return {
      id: row.profile_id,
      ownerName: ownerNames.get(row.profile_id) ?? "",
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
      bundlePriceCents: bundleByInstaller.get(row.profile_id) ?? null,
      inventorySummary: "",
    };
  });

  return { installers, live: true };
}

export interface AgentInstallerHistoryEntry {
  installerId: string;
  /** How many jobs this agent has booked with the installer. */
  bookings: number;
  /** ISO timestamp of the most recent booking with them. */
  lastBookedAt: string;
}

/**
 * The signed-in agent's booking history, grouped by installer — the
 * source for the order flow's "Your installers" section (v2.9).
 * Cancelled jobs don't count (the job never happened). Ordered
 * most-booked first, most recent first on ties. Empty in demo mode /
 * signed out / no history — the section simply doesn't render.
 */
export async function getAgentInstallerHistory(): Promise<
  AgentInstallerHistoryEntry[]
> {
  const supabase = await createServerClient();
  if (!supabase) return [];
  const userId = await currentUserId(supabase);
  if (!userId) return [];

  const { data } = await supabase
    .from("jobs")
    .select("installer_id, created_at")
    .eq("agent_id", userId)
    .not("installer_id", "is", null)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = (data ?? []) as { installer_id: string; created_at: string }[];

  const byInstaller = new Map<string, AgentInstallerHistoryEntry>();
  for (const r of rows) {
    const agg = byInstaller.get(r.installer_id);
    if (agg) {
      agg.bookings += 1;
    } else {
      // Rows arrive newest-first, so the first sighting is the latest.
      byInstaller.set(r.installer_id, {
        installerId: r.installer_id,
        bookings: 1,
        lastBookedAt: r.created_at,
      });
    }
  }
  return [...byInstaller.values()].sort(
    (a, b) =>
      b.bookings - a.bookings || b.lastBookedAt.localeCompare(a.lastBookedAt),
  );
}

// ── Agent dashboard ─────────────────────────────────────────────────────────

export interface AgentDashboardData {
  /** The agent's own profile display name (for the greeting). */
  name: string | null;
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

  const [{ data }, { data: profileRow }] = await Promise.all([
    supabase
      .from("jobs")
      .select(JOB_COLUMNS)
      .eq("agent_id", userId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("profiles").select("name").eq("id", userId).maybeSingle(),
  ]);
  const rows = (data ?? []) as JobRow[];
  const agentName =
    (profileRow as { name: string } | null)?.name ?? null;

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
    name: agentName,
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
  /** The installer's own profile display name (for the greeting). */
  name: string | null;
  available: boolean;
  todaysJobs: LiveJob[];
  assignedJobs: LiveJob[];
  openRequests: LiveJob[];
  pendingRequests: number;
  /** v3.0 home tiles: open-board jobs + directed jobs awaiting the
   *  installer's acceptance — everything waiting on him. */
  pendingAction: number;
  /** Sum of today's non-cancelled job prices (the "Est." tile). */
  todayEstCents: number;
  /** Mon–Sun of the current week with real per-day job counts (the
   *  v3.0 home bar chart); today flagged for the darkest bar. */
  weekChart: { label: string; count: number; isToday: boolean }[];
  /** The next job to run (today first, overdue before future), with
   *  its placement note and how many jobs share its day ("1 of N"). */
  nextStop: {
    job: LiveJob;
    placementNote: string | null;
    dayCount: number;
    dayIndex: number;
  } | null;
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

  const [profileRes, nameRes, assignedRes, openRes, reviewsRes, assetsRes] =
    await Promise.all([
      supabase
        .from("installer_profiles")
        .select("business_name, available")
        .eq("profile_id", userId)
        .maybeSingle(),
      supabase.from("profiles").select("name").eq("id", userId).maybeSingle(),
      supabase
        .from("jobs")
        .select(`${JOB_COLUMNS}, notes`)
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

  const assigned = (assignedRes.data ?? []) as (JobRow & {
    notes: string | null;
  })[];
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

  // ── v3.0 home derivations ──────────────────────────────────────
  const liveAssigned = assigned.filter(
    (r) => r.status !== "completed" && r.status !== "cancelled",
  );
  const pendingAction =
    open.length +
    assigned.filter(
      (r) =>
        r.status === "requested" || r.status === "awaiting_acceptance",
    ).length;
  const todayEstCents = assigned
    .filter((r) => r.scheduled_date === today && r.status !== "cancelled")
    .reduce((s, r) => s + (r.price_cents ?? 0), 0);

  // Mon–Sun of the current week (launch-market dates are ISO strings,
  // so weekday math runs on the UTC-anchored parse like formatJobDate).
  const monday = new Date(`${today}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const weekChart = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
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
      isToday: iso === today,
    };
  });

  // Next stop: today's remaining jobs first, then overdue, then the
  // nearest future day — the assigned query already arrives in
  // scheduled-date order, so the first row of the best bucket wins.
  const datedLive = liveAssigned.filter((r) => r.scheduled_date != null);
  const nextRow =
    datedLive.find((r) => r.scheduled_date === today) ??
    datedLive.find((r) => (r.scheduled_date as string) < today) ??
    datedLive[0] ??
    null;
  const nextStop = nextRow
    ? {
        job: toJob(nextRow),
        placementNote: splitComposedNotes(nextRow.notes).notes || null,
        dayCount: liveAssigned.filter(
          (r) => r.scheduled_date === nextRow.scheduled_date,
        ).length,
        dayIndex:
          liveAssigned
            .filter((r) => r.scheduled_date === nextRow.scheduled_date)
            .findIndex((r) => r.id === nextRow.id) + 1,
      }
    : null;

  return {
    businessName: profile?.business_name ?? null,
    name: (nameRes.data as { name: string } | null)?.name ?? null,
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
    pendingAction,
    todayEstCents,
    weekChart,
    nextStop,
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

/**
 * Has a removal already been booked against this install? Derived —
 * never stored: a non-cancelled removal job of the same agent whose
 * creation timeline entry links back to the install ("Removal
 * requested from job #xxxxxxxx", written by the one-tap flow). This
 * is what makes a bundle's included removal single-use.
 */
async function removalBookedForInstall(
  supabase: SupabaseClient,
  agentId: string,
  installJobId: string,
): Promise<boolean> {
  const { data: removalRows } = await supabase
    .from("jobs")
    .select("id")
    .eq("agent_id", agentId)
    .eq("service", "removal")
    .neq("status", "cancelled");
  const ids = ((removalRows ?? []) as { id: string }[]).map((r) => r.id);
  if (ids.length === 0) return false;
  const { data: linkEvents } = await supabase
    .from("job_events")
    .select("note")
    .in("job_id", ids)
    .eq("status", "requested");
  return ((linkEvents ?? []) as { note: string | null }[]).some((e) =>
    noteLinksRemovalToInstall(e.note, installJobId),
  );
}

// ── Job detail (Soldview Track) ─────────────────────────────────────────────

export interface JobEventItem {
  id: string;
  status: JobStatusId;
  note: string | null;
  actorLabel: string | null;
  /** ISO timestamp; format in the UI. */
  createdAt: string;
}

export interface JobDetail {
  id: string;
  agentId: string;
  installerId: string | null;
  service: ServiceId;
  address: string;
  city: string;
  zip: string | null;
  status: JobStatusId;
  scheduledDate: string;
  scheduledDateIso: string | null;
  priceCents: number | null;
  /** Booked as an install + removal bundle (the creation timeline
   *  entry carries the bundle marker — lib/bundle.ts). */
  bundle: boolean;
  /** The bundle's included removal has already been booked (derived
   *  from the removal link-back; the entitlement is single-use). */
  bundleRemovalBooked: boolean;
  notes: string | null;
  completionNotes: string | null;
  beforePhotoPath: string | null;
  afterPhotoPath: string | null;
  /** Short-lived signed URLs for display; null when no photo / no bucket. */
  beforePhotoUrl: string | null;
  afterPhotoUrl: string | null;
  /** AI photo-check result (migration …00005); null until a check ran
   *  or while that migration is unapplied. Advisory only. */
  photoAiVerdict: string | null;
  photoAiNote: string | null;
  createdAt: string;
  agentName: string | null;
  installerName: string | null;
  installerBusiness: string | null;
  events: JobEventItem[];
  review: { rating: number; text: string | null } | null;
  viewer: { id: string; role: UserRole | null };
  isAgent: boolean;
  isInstaller: boolean;
  isAdmin: boolean;
}

interface JobDetailRow extends JobRow {
  zip: string | null;
  notes: string | null;
  before_photo_url: string | null;
  after_photo_url: string | null;
  completion_notes: string | null;
}

/**
 * One job with its timeline, parties, photos and review — everything
 * /jobs/[id] renders. Returns null when the job doesn't exist OR the
 * signed-in viewer may not see it (RLS filters it out); the page turns
 * both into a 404. Photo URLs are signed for one hour via the viewer's
 * own client, so storage policies decide who actually gets pixels.
 */
export async function getJobDetail(jobId: string): Promise<JobDetail | null> {
  const supabase = await createServerClient();
  if (!supabase) return null;
  const viewerId = await currentUserId(supabase);
  if (!viewerId) return null;

  const { data } = await supabase
    .from("jobs")
    .select(
      `${JOB_COLUMNS}, zip, notes, before_photo_url, after_photo_url, completion_notes`,
    )
    .eq("id", jobId)
    .maybeSingle();
  if (!data) return null;
  const job = data as JobDetailRow;

  const [{ data: viewerProfile }, { data: eventRows }, { data: reviewRows }] =
    await Promise.all([
      supabase.from("profiles").select("role").eq("id", viewerId).maybeSingle(),
      supabase
        .from("job_events")
        .select("id, status, note, actor_id, created_at")
        .eq("job_id", jobId)
        .order("created_at", { ascending: true }),
      supabase
        .from("reviews")
        .select("rating, text")
        .eq("job_id", jobId)
        .limit(1),
    ]);

  const role = (viewerProfile as { role: UserRole } | null)?.role ?? null;

  const nameIds = [
    job.agent_id,
    ...(job.installer_id ? [job.installer_id] : []),
    ...((eventRows ?? []) as { actor_id: string | null }[])
      .map((e) => e.actor_id)
      .filter((x): x is string => !!x),
  ];
  const [names, businessNames] = await Promise.all([
    profileNames(supabase, [...new Set(nameIds)]),
    job.installer_id
      ? installerBusinessNames(supabase, [job.installer_id])
      : Promise.resolve(new Map<string, string>()),
  ]);

  // Signed photo URLs — best effort: the job-photos bucket only exists
  // once migration 20261202000003 has been applied.
  async function signedUrl(path: string | null): Promise<string | null> {
    if (!path) return null;
    const { data: signed, error } = await supabase!.storage
      .from("job-photos")
      .createSignedUrl(path, 3600);
    return error ? null : (signed?.signedUrl ?? null);
  }
  const [beforePhotoUrl, afterPhotoUrl] = await Promise.all([
    signedUrl(job.before_photo_url),
    signedUrl(job.after_photo_url),
  ]);

  // AI photo-check columns live in migration …00005 — queried apart so
  // a not-yet-applied migration degrades to "no verdict" instead of
  // breaking the whole job page.
  const { data: aiRow } = await supabase
    .from("jobs")
    .select("photo_ai_verdict, photo_ai_note")
    .eq("id", jobId)
    .maybeSingle();
  const ai = (aiRow ?? null) as {
    photo_ai_verdict: string | null;
    photo_ai_note: string | null;
  } | null;

  const review = ((reviewRows ?? []) as { rating: number; text: string | null }[])[0];

  // Bundle entitlement (lib/bundle.ts): the marker rides the creation
  // timeline entry; redemption is derived from the removal link-back.
  const bundle =
    job.service === "installation" &&
    notesShowBundle(
      ((eventRows ?? []) as { status: JobStatusId; note: string | null }[])
        .filter((e) => e.status === "requested")
        .map((e) => e.note),
    );
  const bundleRemovalBooked = bundle
    ? await removalBookedForInstall(supabase, job.agent_id, job.id)
    : false;

  return {
    id: job.id,
    agentId: job.agent_id,
    installerId: job.installer_id,
    service: job.service,
    address: job.address,
    city: job.city,
    zip: job.zip,
    status: job.status,
    scheduledDate: formatJobDate(job.scheduled_date),
    scheduledDateIso: job.scheduled_date,
    priceCents: job.price_cents,
    bundle,
    bundleRemovalBooked,
    notes: job.notes,
    completionNotes: job.completion_notes,
    beforePhotoPath: job.before_photo_url,
    afterPhotoPath: job.after_photo_url,
    beforePhotoUrl,
    afterPhotoUrl,
    photoAiVerdict: ai?.photo_ai_verdict ?? null,
    photoAiNote: ai?.photo_ai_note ?? null,
    createdAt: job.created_at,
    agentName: names.get(job.agent_id) ?? null,
    installerName: job.installer_id
      ? (names.get(job.installer_id) ?? null)
      : null,
    installerBusiness: job.installer_id
      ? (businessNames.get(job.installer_id) ?? null)
      : null,
    events: (
      (eventRows ?? []) as {
        id: string;
        status: JobStatusId;
        note: string | null;
        actor_id: string | null;
        created_at: string;
      }[]
    ).map((e) => ({
      id: e.id,
      status: e.status,
      note: e.note,
      actorLabel: e.actor_id ? (names.get(e.actor_id) ?? null) : null,
      createdAt: e.created_at,
    })),
    review: review ? { rating: review.rating, text: review.text } : null,
    viewer: { id: viewerId, role },
    isAgent: job.agent_id === viewerId,
    isInstaller: job.installer_id === viewerId,
    isAdmin: role === "admin",
  };
}

// ── Profile / storefront settings ───────────────────────────────────────────

export interface InstallerSettingsData {
  name: string;
  phone: string | null;
  businessName: string;
  baseTown: string | null;
  coverageTowns: string[];
  services: ServiceId[];
  serviceRadiusMiles: number | null;
  available: boolean;
  bio: string | null;
  /** Install + removal bundle price (cents); null = not offered.
   *  Lives in its own column (migration 20261206000006) and reads as
   *  null until that migration is applied. */
  bundlePriceCents: number | null;
}

export interface AgentSettingsData {
  name: string;
  phone: string | null;
  brokerage: string | null;
  licenseNo: string | null;
  homeTown: string | null;
}

/** The signed-in installer's own profile + storefront row. */
export async function getInstallerSettings(): Promise<InstallerSettingsData | null> {
  const supabase = await createServerClient();
  if (!supabase) return null;
  const userId = await currentUserId(supabase);
  if (!userId) return null;

  const [{ data: profile }, { data: storefront }] = await Promise.all([
    supabase.from("profiles").select("name, phone").eq("id", userId).maybeSingle(),
    supabase
      .from("installer_profiles")
      .select(
        "business_name, base_town, coverage_towns, services, service_radius_miles, available, bio",
      )
      .eq("profile_id", userId)
      .maybeSingle(),
  ]);
  if (!profile || !storefront) return null;

  // Bundle price: separate query (migration 20261206000006) so an
  // unapplied migration reads as "no bundle offered", never an error.
  const { data: bundleRow } = await supabase
    .from("installer_profiles")
    .select("bundle_price_cents")
    .eq("profile_id", userId)
    .maybeSingle();
  const bundlePriceCents =
    (bundleRow as { bundle_price_cents: number | null } | null)
      ?.bundle_price_cents ?? null;

  const p = profile as { name: string; phone: string | null };
  const s = storefront as {
    business_name: string;
    base_town: string | null;
    coverage_towns: string[];
    services: ServiceId[];
    service_radius_miles: number | null;
    available: boolean;
    bio: string | null;
  };
  return {
    name: p.name,
    phone: p.phone,
    businessName: s.business_name,
    baseTown: s.base_town,
    coverageTowns: s.coverage_towns,
    services: s.services,
    serviceRadiusMiles: s.service_radius_miles,
    available: s.available,
    bio: s.bio,
    bundlePriceCents,
  };
}

/** The signed-in agent's own profile + agent row. */
export async function getAgentSettings(): Promise<AgentSettingsData | null> {
  const supabase = await createServerClient();
  if (!supabase) return null;
  const userId = await currentUserId(supabase);
  if (!userId) return null;

  const [{ data: profile }, { data: agent }] = await Promise.all([
    supabase.from("profiles").select("name, phone").eq("id", userId).maybeSingle(),
    supabase
      .from("agent_profiles")
      .select("brokerage, license_no, home_town")
      .eq("profile_id", userId)
      .maybeSingle(),
  ]);
  if (!profile) return null;
  const p = profile as { name: string; phone: string | null };
  const a = (agent ?? {}) as {
    brokerage?: string | null;
    license_no?: string | null;
    home_town?: string | null;
  };
  return {
    name: p.name,
    phone: p.phone,
    brokerage: a.brokerage ?? null,
    licenseNo: a.license_no ?? null,
    homeTown: a.home_town ?? null,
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

// ── Installer Jobs / Routes / Inventory pages ───────────────────────────────

export interface InstallerJobsData {
  /** Jobs assigned to the signed-in installer (all statuses). */
  assigned: LiveJob[];
  /** Unassigned jobs on the open board. */
  open: LiveJob[];
}

/**
 * Every job the installer Jobs page needs: their assigned jobs plus
 * the open board, with agent names as the party labels. Null only in
 * demo mode / signed out.
 */
export async function getInstallerJobs(): Promise<InstallerJobsData | null> {
  const supabase = await createServerClient();
  if (!supabase) return null;
  const userId = await currentUserId(supabase);
  if (!userId) return null;

  const [assignedRes, openRes] = await Promise.all([
    supabase
      .from("jobs")
      .select(JOB_COLUMNS)
      .eq("installer_id", userId)
      .order("scheduled_date", { ascending: true, nullsFirst: false })
      .limit(100),
    supabase
      .from("jobs")
      .select(JOB_COLUMNS)
      .is("installer_id", null)
      .in("status", ["requested", "awaiting_acceptance"])
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const assigned = (assignedRes.data ?? []) as JobRow[];
  const open = (openRes.data ?? []) as JobRow[];
  const agentNames = await profileNames(supabase, [
    ...new Set([...assigned, ...open].map((r) => r.agent_id)),
  ]);
  const toJob = (r: JobRow) =>
    toLiveJob(r, agentNames.get(r.agent_id) ?? "Agent");
  return { assigned: assigned.map(toJob), open: open.map(toJob) };
}

export interface RouteStop extends LiveJob {
  zip: string | null;
  /** Equipment the agent listed on the order (parsed back out of the
   *  composed notes) — drives the routes morning load list. Equipment
   *  TYPES only: jobs never name a specific asset id. */
  equipment: string[];
  /** The order's placement notes (parsed back out of the composed
   *  notes) — the "Install • Mulch bed" line on the stop cards. */
  placementNotes: string | null;
}

/**
 * Assigned jobs that have a scheduled date — the Routes page source.
 * Cancelled jobs are excluded; everything else (including overdue)
 * stays so the day plan is honest.
 */
export async function getInstallerRouteStops(): Promise<RouteStop[] | null> {
  const supabase = await createServerClient();
  if (!supabase) return null;
  const userId = await currentUserId(supabase);
  if (!userId) return null;

  const { data } = await supabase
    .from("jobs")
    .select(`${JOB_COLUMNS}, zip, notes`)
    .eq("installer_id", userId)
    .not("scheduled_date", "is", null)
    .neq("status", "cancelled")
    .order("scheduled_date", { ascending: true })
    .limit(100);
  const rows = (data ?? []) as (JobRow & {
    zip: string | null;
    notes: string | null;
  })[];
  const agentNames = await profileNames(supabase, [
    ...new Set(rows.map((r) => r.agent_id)),
  ]);
  return rows.map((r) => {
    const split = splitComposedNotes(r.notes);
    return {
      ...toLiveJob(r, agentNames.get(r.agent_id) ?? "Agent"),
      zip: r.zip,
      equipment: split.equipment,
      placementNotes: split.notes || null,
    };
  });
}

export interface InstallerAsset {
  id: string;
  assetId: string;
  type: string;
  status: string;
  storageLocation: string | null;
  condition: string | null;
}

/** The signed-in installer's own assets (RLS: owner-only). */
export async function getInstallerAssets(): Promise<InstallerAsset[] | null> {
  const supabase = await createServerClient();
  if (!supabase) return null;
  const userId = await currentUserId(supabase);
  if (!userId) return null;

  const { data } = await supabase
    .from("assets")
    .select("id, asset_id, type, status, storage_location, condition")
    .eq("owner_id", userId)
    .order("asset_id")
    .limit(200);
  return (
    (data ?? []) as {
      id: string;
      asset_id: string;
      type: string;
      status: string;
      storage_location: string | null;
      condition: string | null;
    }[]
  ).map((a) => ({
    id: a.id,
    assetId: a.asset_id,
    type: a.type,
    status: a.status,
    storageLocation: a.storage_location,
    condition: a.condition,
  }));
}

// ── Agent Orders page ───────────────────────────────────────────────────────

/** All of the signed-in agent's jobs (the Orders page), newest first. */
export async function getAgentJobs(): Promise<LiveJob[] | null> {
  const supabase = await createServerClient();
  if (!supabase) return null;
  const userId = await currentUserId(supabase);
  if (!userId) return null;

  const { data } = await supabase
    .from("jobs")
    .select(JOB_COLUMNS)
    .eq("agent_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = (data ?? []) as JobRow[];
  const businessNames = await installerBusinessNames(supabase, [
    ...new Set(rows.map((r) => r.installer_id).filter((x): x is string => !!x)),
  ]);
  return rows.map((r) =>
    toLiveJob(
      r,
      r.installer_id
        ? (businessNames.get(r.installer_id) ?? "Installer")
        : "Open board — awaiting an installer",
    ),
  );
}

// ── Agent: signs currently out ──────────────────────────────────────────────

export interface SignOut {
  job: LiveJob;
  installerId: string | null;
  /** Equipment recorded on the install (from its composed notes). */
  equipment: string[];
  /** The install's placement notes, carried over for follow-up visits. */
  placementNotes: string | null;
  /** When the install completed, pre-formatted ("Fri, Dec 5"). */
  installedDate: string;
  /** The install's completion moment as an ISO timestamp (fallback:
   *  its scheduled date) — drives the Signs board "15d" counter. */
  installedAtIso: string | null;
  /** A removal for this sign is booked and still in flight (not
   *  completed, not cancelled) — the Signs board's "pending" status.
   *  Derived like the removal matching above: the one-tap link-back,
   *  or a plain removal at the same property posted after the install. */
  removalBooked: boolean;
  /** When the agent marked this listing sold (jobs.sold_at, migration
   *  20261219000007); null = not sold — including while that migration
   *  is unapplied, which reads as "not sold", never an error. */
  soldAt: string | null;
  /** A proof photo is on file (its private URL stays on the job page). */
  hasProofPhoto: boolean;
  /** Short-lived signed URL for the install's proof photo, for the
   *  signs list/map thumbnails; null when there's no photo or the
   *  bucket can't sign it. The full record stays on the job page. */
  photoUrl: string | null;
  /** Booked as an install + removal bundle — its removal is included. */
  bundle: boolean;
  /** The bundle's included removal has already been booked (derived
   *  from the removal link-back; the entitlement is single-use). */
  bundleRemovalBooked: boolean;
}

interface SignRow extends JobRow {
  notes: string | null;
  before_photo_url: string | null;
  after_photo_url: string | null;
}

const normalizePlace = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * The agent's signs that are still out: installations that completed
 * and have no completed removal against them yet. A removal counts
 * against an install when it was created from it (the one-tap flow's
 * first timeline entry names the source job, "Removal requested from
 * job #xxxxxxxx") or — for removals booked the plain way — when it
 * completed at the same address + city after the install was posted.
 * Null only in demo mode / signed out.
 */
export async function getAgentSignsOut(): Promise<SignOut[] | null> {
  const supabase = await createServerClient();
  if (!supabase) return null;
  const userId = await currentUserId(supabase);
  if (!userId) return null;

  const { data } = await supabase
    .from("jobs")
    .select(`${JOB_COLUMNS}, notes, before_photo_url, after_photo_url`)
    .eq("agent_id", userId)
    .in("service", ["installation", "removal"])
    .eq("status", "completed")
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = (data ?? []) as SignRow[];
  const installs = rows.filter((r) => r.service === "installation");
  if (installs.length === 0) return [];
  const removals = rows.filter((r) => r.service === "removal");

  // Which installs do the completed removals belong to?
  const linkedInstallPrefixes = new Set<string>();
  if (removals.length > 0) {
    const { data: linkEvents } = await supabase
      .from("job_events")
      .select("note")
      .in(
        "job_id",
        removals.map((r) => r.id),
      )
      .eq("status", "requested");
    for (const e of (linkEvents ?? []) as { note: string | null }[]) {
      const m = e.note?.match(/Removal requested from job #([0-9a-f]{8})/i);
      if (m) linkedInstallPrefixes.add(m[1].toLowerCase());
    }
  }
  const removedPlaces = new Set(
    removals.map((r) => `${normalizePlace(r.address)}|${normalizePlace(r.city)}`),
  );

  const stillOut = installs.filter((inst) => {
    if (linkedInstallPrefixes.has(inst.id.slice(0, 8).toLowerCase())) {
      return false;
    }
    // Plain-booked removal at the same property, posted after the install.
    const key = `${normalizePlace(inst.address)}|${normalizePlace(inst.city)}`;
    const matchedByPlace = removals.some(
      (r) =>
        `${normalizePlace(r.address)}|${normalizePlace(r.city)}` === key &&
        r.created_at >= inst.created_at &&
        removedPlaces.has(key),
    );
    return !matchedByPlace;
  });
  if (stillOut.length === 0) return [];

  // Completion dates from the installs' own timelines.
  const { data: completedEvents } = await supabase
    .from("job_events")
    .select("job_id, created_at")
    .in(
      "job_id",
      stillOut.map((r) => r.id),
    )
    .eq("status", "completed")
    .order("created_at", { ascending: false });
  const completedAt = new Map<string, string>();
  for (const e of (completedEvents ?? []) as {
    job_id: string;
    created_at: string;
  }[]) {
    if (!completedAt.has(e.job_id)) completedAt.set(e.job_id, e.created_at);
  }

  const businessNames = await installerBusinessNames(supabase, [
    ...new Set(
      stillOut.map((r) => r.installer_id).filter((x): x is string => !!x),
    ),
  ]);

  // Bundle state per install (lib/bundle.ts): the marker rides the
  // install's creation entry; "booked" derives from ANY non-cancelled
  // removal linking back — including one still in flight, which is
  // exactly the double-redemption case the badge must show as used.
  const { data: creationEvents } = await supabase
    .from("job_events")
    .select("job_id, note")
    .in(
      "job_id",
      stillOut.map((r) => r.id),
    )
    .eq("status", "requested");
  const bundleInstallIds = new Set<string>();
  for (const e of (creationEvents ?? []) as {
    job_id: string;
    note: string | null;
  }[]) {
    if (e.note && notesShowBundle([e.note])) bundleInstallIds.add(e.job_id);
  }
  const bookedPrefixes = new Set<string>();
  if (bundleInstallIds.size > 0) {
    const { data: allRemovalRows } = await supabase
      .from("jobs")
      .select("id")
      .eq("agent_id", userId)
      .eq("service", "removal")
      .neq("status", "cancelled");
    const allRemovalIds = ((allRemovalRows ?? []) as { id: string }[]).map(
      (r) => r.id,
    );
    if (allRemovalIds.length > 0) {
      const { data: bookedEvents } = await supabase
        .from("job_events")
        .select("note")
        .in("job_id", allRemovalIds)
        .eq("status", "requested");
      for (const e of (bookedEvents ?? []) as { note: string | null }[]) {
        const m = e.note?.match(/Removal requested from job #([0-9a-f]{8})/i);
        if (m) bookedPrefixes.add(m[1].toLowerCase());
      }
    }
  }

  // Signs board derivations (v3.7): is a removal for this sign booked
  // and still in flight ("pending"), and has the agent marked the
  // listing sold? Active removals match an install by the same two
  // signals the completed-removal exclusion uses — the one-tap
  // link-back, or same property posted after the install.
  const { data: activeRemovalRows } = await supabase
    .from("jobs")
    .select("id, address, city, created_at")
    .eq("agent_id", userId)
    .eq("service", "removal")
    .not("status", "in", "(completed,cancelled)");
  const activeRemovals = (activeRemovalRows ?? []) as {
    id: string;
    address: string;
    city: string;
    created_at: string;
  }[];
  const activeLinkedPrefixes = new Set<string>();
  if (activeRemovals.length > 0) {
    const { data: activeLinkEvents } = await supabase
      .from("job_events")
      .select("note")
      .in(
        "job_id",
        activeRemovals.map((r) => r.id),
      )
      .eq("status", "requested");
    for (const e of (activeLinkEvents ?? []) as { note: string | null }[]) {
      const m = e.note?.match(/Removal requested from job #([0-9a-f]{8})/i);
      if (m) activeLinkedPrefixes.add(m[1].toLowerCase());
    }
  }
  const removalBookedFor = (inst: SignRow): boolean => {
    if (activeLinkedPrefixes.has(inst.id.slice(0, 8).toLowerCase())) {
      return true;
    }
    const key = `${normalizePlace(inst.address)}|${normalizePlace(inst.city)}`;
    return activeRemovals.some(
      (r) =>
        `${normalizePlace(r.address)}|${normalizePlace(r.city)}` === key &&
        r.created_at >= inst.created_at,
    );
  };

  // Sold state (jobs.sold_at, migration 20261219000007) — read apart,
  // like the bundle price, so an unapplied migration reads as "not
  // sold" for every sign instead of breaking the signs query.
  const soldAtByJob = new Map<string, string | null>();
  const { data: soldRows, error: soldError } = await supabase
    .from("jobs")
    .select("id, sold_at")
    .in(
      "id",
      stillOut.map((r) => r.id),
    );
  if (!soldError) {
    for (const r of (soldRows ?? []) as {
      id: string;
      sold_at: string | null;
    }[]) {
      soldAtByJob.set(r.id, r.sold_at);
    }
  }

  // Signed thumbnail URLs for the proof photos (best effort — the
  // job-photos bucket only exists once migration 20261202000003 has
  // been applied; a failure just means no thumbnail).
  const photoUrls = new Map<string, string | null>();
  await Promise.all(
    stillOut.map(async (r) => {
      const path = r.before_photo_url ?? r.after_photo_url;
      if (!path) {
        photoUrls.set(r.id, null);
        return;
      }
      const { data: signed, error } = await supabase.storage
        .from("job-photos")
        .createSignedUrl(path, 3600);
      photoUrls.set(r.id, error ? null : (signed?.signedUrl ?? null));
    }),
  );

  return stillOut.map((r) => {
    const { notes, equipment } = splitComposedNotes(r.notes);
    const completedIso = completedAt.get(r.id);
    const bundle = bundleInstallIds.has(r.id);
    return {
      job: toLiveJob(
        r,
        r.installer_id
          ? (businessNames.get(r.installer_id) ?? "Installer")
          : "Open board",
      ),
      installerId: r.installer_id,
      equipment,
      placementNotes: notes || null,
      installedDate: completedIso
        ? formatJobDate(completedIso.slice(0, 10))
        : formatJobDate(r.scheduled_date),
      installedAtIso:
        completedIso ??
        (r.scheduled_date ? `${r.scheduled_date}T12:00:00Z` : null),
      removalBooked: removalBookedFor(r),
      soldAt: soldAtByJob.get(r.id) ?? null,
      hasProofPhoto: Boolean(r.before_photo_url || r.after_photo_url),
      photoUrl: photoUrls.get(r.id) ?? null,
      bundle,
      bundleRemovalBooked:
        bundle && bookedPrefixes.has(r.id.slice(0, 8).toLowerCase()),
    };
  });
}
