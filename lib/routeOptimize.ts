/**
 * Stop-order optimization for the installer routes page (navigation
 * stage 1). Pure functions — no I/O, no maps provider.
 *
 * The optimizer is a heuristic, and the UI labels it as one: try a
 * nearest-neighbor path from every possible start stop, keep the
 * shortest, then improve it with 2-opt segment reversals. Distances
 * are straight-line (haversine) between geocoded points — good enough
 * to order a day's stops sensibly, NOT a road-network route and never
 * presented as drive time or ETA.
 *
 * Honesty contract (planDayStops): the optimized order is only used
 * when EVERY stop in the day geocoded. If any address is unknown, the
 * day keeps its scheduled order and `optimized` is false, so the UI
 * can label it "Scheduled order" instead of pretending.
 */

import type { GeoPoint } from "./geocode";

const EARTH_RADIUS_KM = 6371;

export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export function pathLengthKm(points: GeoPoint[], order: number[]): number {
  let total = 0;
  for (let i = 1; i < order.length; i++) {
    total += haversineKm(points[order[i - 1]], points[order[i]]);
  }
  return total;
}

function nearestNeighborOrder(points: GeoPoint[], start: number): number[] {
  const n = points.length;
  const visited = new Array<boolean>(n).fill(false);
  const order = [start];
  visited[start] = true;
  while (order.length < n) {
    const last = points[order[order.length - 1]];
    let next = -1;
    let nextDist = Infinity;
    for (let i = 0; i < n; i++) {
      if (visited[i]) continue;
      const d = haversineKm(last, points[i]);
      if (d < nextDist) {
        nextDist = d;
        next = i;
      }
    }
    order.push(next);
    visited[next] = true;
  }
  return order;
}

function twoOptImprove(points: GeoPoint[], order: number[]): number[] {
  const n = order.length;
  const result = [...order];
  const dist = (i: number, j: number) => haversineKm(points[i], points[j]);
  let improved = true;
  let guard = 0;
  while (improved && guard++ < 100) {
    improved = false;
    for (let i = 0; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        const prev = result[i - 1] as number | undefined;
        const next = result[j + 1] as number | undefined;
        const before =
          (prev !== undefined ? dist(prev, result[i]) : 0) +
          (next !== undefined ? dist(result[j], next) : 0);
        const after =
          (prev !== undefined ? dist(prev, result[j]) : 0) +
          (next !== undefined ? dist(result[i], next) : 0);
        if (after < before - 1e-9) {
          let lo = i;
          let hi = j;
          while (lo < hi) {
            [result[lo], result[hi]] = [result[hi], result[lo]];
            lo += 1;
            hi -= 1;
          }
          improved = true;
        }
      }
    }
  }
  return result;
}

/**
 * Return the indices of `points` in an efficient visiting order
 * (nearest neighbor from the best start, then 2-opt). The path is
 * open — no return to the start — matching a day of stops that begins
 * wherever the installer is (the maps link treats current location as
 * the implicit start).
 */
export function optimizeStopOrder(points: GeoPoint[]): number[] {
  const n = points.length;
  if (n <= 2) return points.map((_, i) => i);
  let best: number[] | null = null;
  let bestLength = Infinity;
  for (let start = 0; start < n; start++) {
    const candidate = nearestNeighborOrder(points, start);
    const length = pathLengthKm(points, candidate);
    if (length < bestLength) {
      bestLength = length;
      best = candidate;
    }
  }
  return twoOptImprove(points, best ?? points.map((_, i) => i));
}

export interface DayRoutePlan<T> {
  stops: T[];
  /** True only when every stop geocoded and the order comes from the
   *  optimizer. False = scheduled order (fallback or single stop). */
  optimized: boolean;
}

/**
 * Plan one day's stop order. `geocoded` is keyed by the exact address
 * strings `addressOf` produces (see geocodeAddresses). Any stop whose
 * address didn't geocode keeps the whole day in scheduled order.
 */
export function planDayStops<T>(
  stops: T[],
  addressOf: (stop: T) => string,
  geocoded: Map<string, GeoPoint | null>,
): DayRoutePlan<T> {
  if (stops.length < 2) return { stops, optimized: false };
  const points: GeoPoint[] = [];
  for (const stop of stops) {
    const point = geocoded.get(addressOf(stop));
    if (!point) return { stops, optimized: false };
    points.push(point);
  }
  const order = optimizeStopOrder(points);
  return { stops: order.map((i) => stops[i]), optimized: true };
}
