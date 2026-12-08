/**
 * Keyless geocoding for installer route planning (navigation stage 1).
 *
 * Uses OpenStreetMap Nominatim — no API key, no paid service (Chase's
 * standing rule: nothing keyed gets added without his say-so). Called
 * server-side only, with the conservative use Nominatim's usage policy
 * asks for: requests are sequential and spaced, results are cached in
 * module memory so repeat page loads don't re-ask for the same
 * addresses, and a per-call cap + overall deadline keep a slow or
 * unreachable geocoder from hanging the routes page.
 *
 * Honesty contract: a lookup that fails, times out, or is skipped
 * returns null — callers must treat null as "unknown location" and
 * degrade, never guess coordinates.
 */

export interface GeoPoint {
  lat: number;
  lon: number;
}

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const FETCH_TIMEOUT_MS = 5_000;
const MIN_INTERVAL_MS = 250;
const MAX_UNIQUE_PER_CALL = 40;
const OVERALL_DEADLINE_MS = 10_000;

/** Process-lifetime cache: normalized address -> point (or null when
 *  Nominatim genuinely has no match). Deadline/cap skips are NOT
 *  cached — they were never actually looked up. */
const cache = new Map<string, GeoPoint | null>();
let lastFetchAt = 0;

function normalize(address: string): string {
  return address.trim().toLowerCase().replace(/\s+/g, " ");
}

async function fetchPoint(query: string): Promise<GeoPoint | null> {
  const wait = lastFetchAt + MIN_INTERVAL_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastFetchAt = Date.now();
  const params = new URLSearchParams({
    format: "jsonv2",
    limit: "1",
    countrycodes: "us",
    q: query,
  });
  try {
    const res = await fetch(`${NOMINATIM_URL}?${params.toString()}`, {
      headers: {
        "User-Agent":
          "SoldviewRoutePlanner/1.0 (+https://soldview-xi.vercel.app)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { lat?: string; lon?: string }[];
    const first = Array.isArray(data) ? data[0] : undefined;
    if (!first?.lat || !first?.lon) return null;
    const lat = Number(first.lat);
    const lon = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { lat, lon };
  } catch {
    return null;
  }
}

/**
 * Geocode a batch of addresses. Returns a map keyed by the EXACT input
 * strings; values are the point, or null when the address couldn't be
 * located. Duplicate inputs (after normalization) are fetched once.
 */
export async function geocodeAddresses(
  addresses: string[],
): Promise<Map<string, GeoPoint | null>> {
  const result = new Map<string, GeoPoint | null>();
  const startedAt = Date.now();

  const byKey = new Map<string, string[]>();
  for (const address of addresses) {
    const key = normalize(address);
    const list = byKey.get(key) ?? [];
    list.push(address);
    byKey.set(key, list);
  }

  let fetched = 0;
  for (const [key, originals] of byKey) {
    let point: GeoPoint | null;
    if (cache.has(key)) {
      point = cache.get(key) ?? null;
    } else if (
      fetched >= MAX_UNIQUE_PER_CALL ||
      Date.now() - startedAt > OVERALL_DEADLINE_MS
    ) {
      point = null; // skipped, not looked up — deliberately not cached
    } else {
      fetched += 1;
      point = await fetchPoint(key);
      cache.set(key, point);
    }
    for (const original of originals) result.set(original, point);
  }
  return result;
}
