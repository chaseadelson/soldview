/**
 * lib/bundle.ts — the install + removal bundle (Chase, 2026-12-06).
 *
 * An installer may offer ONE price covering an installation AND its
 * later removal ("$75 for install AND removal"). Single-service
 * booking always remains available; the bundle is an extra choice the
 * agent makes at booking, never a default forced on anyone.
 *
 * Where the price lives:
 *  - The installer's own storefront setting —
 *    installer_profiles.bundle_price_cents (migration 20261206000006),
 *    surfaced on the installer shape as `bundlePriceCents`. Blank /
 *    unset = not offered. A stored value of 0 or less means the
 *    installer explicitly offers no bundle.
 *  - Config fallback for installer #1 (Chase) only:
 *    platformConfig.installerOneBundleCents ($75, his stated example),
 *    mirroring how jobPriceDefaults carry installer #1's rates. No
 *    other installer ever inherits a bundle price from config — a
 *    bundle price is never invented.
 *
 * How the entitlement is recorded (no jobs-table marker column exists,
 * so — exactly like the one-tap removal link-back — it rides the
 * job's timeline): a bundled install's creation entry in job_events
 * carries BUNDLE_MARKER. The removal booked against it is priced $0
 * and its creation entry carries BUNDLE_REDEMPTION_NOTE. Redemption is
 * derived, never stored: a non-cancelled removal whose creation entry
 * links back to the install ("Removal requested from job #xxxxxxxx")
 * means the bundle's removal has been used.
 *
 * Pure functions only — the same inputs always produce the same
 * answers, and nothing here touches the database.
 */

import { formatCents, platformConfig } from "./config";
import type { SeedInstaller } from "./seed";

/** Seed id of installer #1 (Chase / Soldview) — see lib/seed.ts. */
export const INSTALLER_ONE_ID = "installer-chase-adelson";

/** Marker phrase written into a bundled install's creation timeline
 *  entry. Detection is a substring scan of that entry's note. */
export const BUNDLE_MARKER = "Install + Removal bundle";

/** Exact note recorded when a bundled removal is redeemed. */
export const BUNDLE_REDEMPTION_NOTE =
  "Removal covered by install bundle — no charge.";

/** The creation-note suffix for a bundled install. */
export function bundleCreationNote(bundlePriceCents: number): string {
  return `${BUNDLE_MARKER} — removal included (${formatCents(bundlePriceCents)} bundle)`;
}

type BundleCarrier = Pick<SeedInstaller, "id" | "bundlePriceCents">;

/**
 * The bundle price this installer offers, in cents — or null when no
 * bundle is offered. The installer's own setting wins; installer #1
 * falls back to the config bundle; everyone else gets null.
 */
export function resolveBundlePriceCents(
  installer: BundleCarrier,
): number | null {
  const own = installer.bundlePriceCents;
  if (own != null) {
    // A stored value is authoritative — even 0/negative, which reads
    // as "explicitly no bundle" and never falls through to config.
    return own > 0 ? own : null;
  }
  if (installer.id === INSTALLER_ONE_ID) {
    return platformConfig.installerOneBundleCents;
  }
  return null;
}

/** True when any of the given timeline notes carries the bundle marker. */
export function notesShowBundle(
  notes: readonly (string | null | undefined)[],
): boolean {
  return notes.some((n) => n != null && n.includes(BUNDLE_MARKER));
}

/** The 8-char job-id prefix the removal link-back note uses. */
export function jobLinkPrefix(jobId: string): string {
  return jobId.slice(0, 8).toLowerCase();
}

/**
 * True when a removal's creation note links it back to the given
 * install job — the same "Removal requested from job #xxxxxxxx"
 * pattern the one-tap flow writes and Signs currently out reads.
 */
export function noteLinksRemovalToInstall(
  note: string | null | undefined,
  installJobId: string,
): boolean {
  if (!note) return false;
  const m = note.match(/Removal requested from job #([0-9a-f]{8})/i);
  return m != null && m[1].toLowerCase() === jobLinkPrefix(installJobId);
}
