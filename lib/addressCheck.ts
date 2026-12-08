/**
 * lib/addressCheck.ts — "Check my address before I book"
 * (agent experience round 2, Marketplace).
 *
 * Given a town + service, explain — per installer — whether the job
 * can be booked there, what it costs, and what the availability
 * picture is. Everything is derived from data the app already has:
 * installer coverage towns + services (installer_profiles in live
 * mode, seed listings in demo), the installer's published rate when
 * one exists, and the platform default rate (lib/config
 * jobPriceDefaults) otherwise.
 *
 * Honesty rules:
 *  - No installer publishes a live calendar, so the appointment
 *    window is ALWAYS stated as "confirmed at booking" — never
 *    invented.
 *  - A price is only shown when a rate actually exists (installer
 *    rate or platform default); otherwise "quoted on acceptance".
 *  - Availability is the installer's own accepting-jobs flag
 *    (availableThisWeek) — nothing stronger is claimed.
 *
 * Pure functions — the same inputs always produce the same text.
 */

import { resolveBundlePriceCents } from "./bundle";
import { formatCents, platformConfig, type ServiceId } from "./config";
import type { SeedInstaller } from "./seed";

/** Every town the platform knows about, grouped by how it's served. */
export const TOWN_GROUPS: { label: string; towns: string[] }[] = [
  { label: "Core coverage", towns: [...platformConfig.coverage.coreTowns] },
  {
    label: "On request",
    towns: [
      ...platformConfig.coverage.onRequestTowns,
      ...platformConfig.coverage.coastalOnRequest,
    ],
  },
];

export const ALL_TOWNS: string[] = TOWN_GROUPS.flatMap((g) => g.towns);

/** Find a known town named anywhere in free text (longest match wins). */
export function detectTown(text: string): string | null {
  const lower = text.toLowerCase();
  let best: string | null = null;
  for (const town of ALL_TOWNS) {
    if (
      lower.includes(town.toLowerCase()) &&
      (best === null || town.length > best.length)
    ) {
      best = town;
    }
  }
  return best;
}

export interface AddressCheckResult {
  installer: SeedInstaller;
  town: string;
  service: ServiceId;
  serviceLabel: string;
  coversTown: boolean;
  offersService: boolean;
  /** The job can be booked with this installer for this town+service. */
  bookable: boolean;
  priceCents: number | null;
  /** Where the price came from — drives the wording. */
  priceSource: "installer" | "standard" | "quote";
  /** Install + removal bundle price when this installer offers one
   *  for an installation check; null otherwise (never invented). */
  bundlePriceCents: number | null;
  /** The installer's accepting-jobs flag. */
  accepting: boolean;
  /** One-line verdict, e.g. "Covers Winter Garden · $75 · accepting jobs". */
  headline: string;
  /** Plain-language explanation, generated from the data above. */
  explanation: string;
}

const sameTown = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

export function checkInstallerForAddress(
  installer: SeedInstaller,
  town: string,
  service: ServiceId,
): AddressCheckResult {
  const serviceLabel =
    platformConfig.services.find((s) => s.id === service)?.label ?? service;

  const coversTown = installer.coverageTowns.some((t) => sameTown(t, town));

  // A service counts as offered when the installer lists it. Prefer the
  // plain entry over a promo/annotated duplicate (same rule as the
  // order flow's price lookup).
  const entry =
    installer.services.find((s) => s.service === service && !s.note) ??
    installer.services.find((s) => s.service === service);
  const offersService = entry !== undefined;

  let priceCents: number | null = null;
  let priceSource: AddressCheckResult["priceSource"] = "quote";
  if (entry?.priceCents != null) {
    priceCents = entry.priceCents;
    priceSource = "installer";
  } else if (offersService) {
    const fallback = platformConfig.jobPriceDefaults[service] ?? null;
    if (fallback != null) {
      priceCents = fallback;
      priceSource = "standard";
    }
  }

  const accepting = installer.availableThisWeek;
  const bookable = coversTown && offersService;

  // The bundle only exists for installations, and only when the
  // installer actually offers one (their setting, or installer #1's
  // config fallback — lib/bundle.ts).
  const bundlePriceCents =
    service === "installation" ? resolveBundlePriceCents(installer) : null;
  const bundleText =
    bundlePriceCents != null
      ? ` They also offer an install + removal bundle at ${formatCents(bundlePriceCents)} — book the install as the bundle and the later removal is included.`
      : "";

  const priceText =
    priceCents != null
      ? priceSource === "installer"
        ? `${formatCents(priceCents)} at ${installer.businessName}'s published rate`
        : `${formatCents(priceCents)} at the Soldview standard rate`
      : "priced on acceptance — no set rate for this service";

  const availabilityText = accepting
    ? "They're accepting jobs right now"
    : "They're marked booked out right now — you can still send the job and let them respond";

  let explanation: string;
  if (bookable) {
    explanation =
      `${installer.businessName} covers ${town} and offers ${serviceLabel.toLowerCase()} — ${priceText}. ` +
      `${availabilityText}. The appointment window itself is confirmed at booking: ` +
      `${installer.businessName} doesn't publish live calendar windows, so the exact day is agreed when the job is accepted.` +
      bundleText;
  } else if (!coversTown && !offersService) {
    explanation =
      `${installer.businessName} doesn't list ${town} in their coverage and doesn't offer ${serviceLabel.toLowerCase()}. ` +
      `The open board can still reach an installer who does.`;
  } else if (!coversTown) {
    explanation =
      `${installer.businessName} offers ${serviceLabel.toLowerCase()} (${priceText}), but doesn't list ${town} in their coverage ` +
      `(they cover ${installer.coverageTowns.join(", ")}). The open board can reach an installer who covers ${town}.`;
  } else {
    explanation =
      `${installer.businessName} covers ${town}, but doesn't list ${serviceLabel.toLowerCase()} among their services. ` +
      `The open board can still find an installer who offers it there.`;
  }

  const headline = [
    coversTown ? `Covers ${town}` : `Doesn't cover ${town}`,
    offersService ? serviceLabel : `No ${serviceLabel.toLowerCase()}`,
    priceCents != null ? formatCents(priceCents) : "Quote on acceptance",
    ...(bundlePriceCents != null
      ? [`${formatCents(bundlePriceCents)} bundle incl. removal`]
      : []),
    accepting ? "Accepting jobs" : "Booked out",
  ].join(" · ");

  return {
    installer,
    town,
    service,
    serviceLabel,
    coversTown,
    offersService,
    bookable,
    priceCents,
    priceSource,
    bundlePriceCents,
    accepting,
    headline,
    explanation,
  };
}

/**
 * Check every installer for a town + service. Bookable installers
 * first (accepting before booked-out), then the rest by name — the
 * agent sees who can actually do the job at the top.
 */
export function checkAddress(
  installers: SeedInstaller[],
  town: string,
  service: ServiceId,
): AddressCheckResult[] {
  return installers
    .map((i) => checkInstallerForAddress(i, town, service))
    .sort((a, b) => {
      if (a.bookable !== b.bookable) return a.bookable ? -1 : 1;
      if (a.accepting !== b.accepting) return a.accepting ? -1 : 1;
      return a.installer.businessName.localeCompare(b.installer.businessName);
    });
}
